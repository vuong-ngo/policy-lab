"""Unit tests for the standalone CTDT FastAPI backend (ctdt_api) and External PEP client."""

from datetime import datetime, timezone
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.testclient import TestClient
import httpx
import pytest

from ctdt_api.auth import AuthContext, _extract_department, get_current_user
from ctdt_api.authz_client import AuthzDecision, DecisionApiClient
from ctdt_api.main import app


def _sample_row(syllabus_id: str = "DC-CNTT-001", khoa: str = "CNTT") -> dict:
    return {
        "id": syllabus_id,
        "khoa": khoa,
        "khoa_ten": "Khoa Công nghệ Thông tin" if khoa == "CNTT" else "Khoa Toán - Tin",
        "ten": "Đề cương An toàn thông tin",
        "noi_dung": "Nội dung gốc",
        "credits": 3,
        "semester": "HK1 2026-2027",
        "course_code": "CNTT301",
        "english_name": "Information Security",
        "knowledge_block": "Kiến thức chuyên ngành",
        "course_type": "required",
        "degree_level": "Đại học",
        "major": "Công nghệ thông tin",
        "hours_theory": 30,
        "hours_practice": 15,
        "hours_self_study": 90,
        "room_equipment": "Lab",
        "prerequisite": "",
        "subsequent_course": "",
        "corequisite": "",
        "summary": "Summary",
        "objectives": "Objectives",
        "clos": [{"code": "CLO1", "description": "Explain CIA triad"}],
        "clo_plo_matrix": [{"clo": "CLO1", "plo": "PLO1", "level": "I"}],
        "textbooks": ["Book A"],
        "references": ["Ref A"],
        "weekly_plan": [{"week": 1, "topic": "Intro", "activities": "Lecture"}],
        "assessments": [
            {"name": "Midterm", "weight": 40, "description": ""},
            {"name": "Final", "weight": 60, "description": ""},
        ],
        "compiled_by": "GV CNTT 01",
        "responsible_lecturer": "GV CNTT 01",
        "compiled_date": "2026-09-01",
        "approved_date": "",
        "approver_name": "",
        "updated_by": "gv_cntt_01",
        "updated_at": datetime(2026, 9, 1, tzinfo=timezone.utc),
    }


def _lecturer_ctx(username: str = "gv_cntt_01", khoa: str = "CNTT") -> AuthContext:
    return AuthContext(
        subject=username,
        full_name=f"{username} Lab",
        roles=["giang_vien"],
        khoa=khoa,
        token="mock-jwt-token",
    )


def test_health_reports_ok_and_degraded():
    client = TestClient(app)
    with patch("ctdt_api.main.db.fetch_one", return_value={"ok": 1}):
        ok = client.get("/health")
    assert ok.status_code == 200
    assert ok.json()["status"] == "ok"
    assert ok.json()["service"] == "ctdt-backend"
    assert ok.json()["db"] is True

    with patch("ctdt_api.main.db.fetch_one", side_effect=RuntimeError("db unreachable")):
        degraded = client.get("/health")
    assert degraded.status_code == 200
    assert degraded.json()["status"] == "degraded"
    assert degraded.json()["db"] is False


def test_me_requires_auth_and_returns_profile_and_engine():
    client = TestClient(app)
    assert client.get("/api/me").status_code == 401

    app.dependency_overrides[get_current_user] = lambda: _lecturer_ctx("gv_cntt_01", "CNTT")
    try:
        with (
            patch(
                "ctdt_api.main.db.fetch_one",
                return_value={"ma": "CNTT", "ten": "Khoa Công nghệ Thông tin"},
            ),
            patch("ctdt_api.main.decision_client.get_active_engine", return_value="cedar"),
        ):
            resp = client.get("/api/me")
    finally:
        app.dependency_overrides.clear()

    assert resp.status_code == 200
    body = resp.json()
    assert body["username"] == "gv_cntt_01"
    assert body["role"] == "giang_vien"
    assert body["khoa"] == "CNTT"
    assert body["khoa_ten"] == "Khoa Công nghệ Thông tin"
    assert body["default_engine"] == "cedar"


def test_list_syllabi_filters_via_external_pep_and_sets_can_edit():
    rows = [_sample_row("DC-CNTT-001", "CNTT"), _sample_row("DC-TOAN-001", "TOAN")]

    def fake_authorize(*, bearer_token, action, resource_type, resource_id, engine=None, purpose="app"):
        assert bearer_token == "mock-jwt-token"
        assert resource_type == "syllabus"
        assert purpose == "list_filter"
        if resource_id == "DC-CNTT-001":
            return AuthzDecision("allow", "same department", "cedar", 1.2, 2.5)
        return AuthzDecision("deny", "different department", "cedar", 1.1, 2.1)

    app.dependency_overrides[get_current_user] = lambda: _lecturer_ctx("gv_cntt_01", "CNTT")
    try:
        with (
            patch("ctdt_api.main.db.fetch_all", return_value=rows),
            patch("ctdt_api.main.decision_client.authorize", side_effect=fake_authorize),
            patch("ctdt_api.main.decision_client.get_active_engine", return_value="cedar"),
        ):
            resp = TestClient(app).get("/api/syllabi")
    finally:
        app.dependency_overrides.clear()

    assert resp.status_code == 200
    body = resp.json()
    assert body["engine"] == "cedar"
    assert [item["id"] for item in body["items"]] == ["DC-CNTT-001"]
    assert body["items"][0]["can_edit"] is True


def test_get_syllabus_404_403_and_200_contracts():
    app.dependency_overrides[get_current_user] = lambda: _lecturer_ctx("gv_cntt_01", "CNTT")
    client = TestClient(app)
    try:
        # 404 when syllabus is not in CTDT DB (Decision API must not be called)
        with (
            patch("ctdt_api.main.db.fetch_one", return_value=None),
            patch("ctdt_api.main.decision_client.authorize") as mock_authz,
        ):
            missing = client.get("/api/syllabi/DC-UNKNOWN")
        assert missing.status_code == 404
        assert not mock_authz.called

        # 403 when Decision API denies view
        deny_dec = AuthzDecision("deny", "Different department.", "opa", 0.9, 1.8)
        with (
            patch("ctdt_api.main.db.fetch_one", return_value={"id": "DC-TOAN-001"}),
            patch("ctdt_api.main.decision_client.authorize", return_value=deny_dec),
        ):
            denied = client.get("/api/syllabi/DC-TOAN-001")
        assert denied.status_code == 403
        assert denied.json()["decision"] == "deny"
        assert denied.json()["reason"] == "Different department."
        assert denied.json()["engine"] == "opa"

        # 200 when view allowed and edit denied -> can_edit=False
        view_ok = AuthzDecision("allow", "Allowed.", "keycloak", 3.4, 5.1)
        edit_no = AuthzDecision("deny", "Read-only.", "keycloak", 2.9, 4.3)
        with (
            patch(
                "ctdt_api.main.db.fetch_one",
                side_effect=[{"id": "DC-CNTT-001"}, _sample_row("DC-CNTT-001", "CNTT")],
            ),
            patch(
                "ctdt_api.main.decision_client.authorize",
                side_effect=[view_ok, edit_no],
            ) as mock_authz,
        ):
            allowed = client.get("/api/syllabi/DC-CNTT-001")
        assert allowed.status_code == 200
        body = allowed.json()
        assert body["id"] == "DC-CNTT-001"
        assert body["can_edit"] is False
        assert body["authz"]["engine"] == "keycloak"
        assert mock_authz.call_args_list[0].kwargs.get("purpose", "app") == "app"
        assert mock_authz.call_args_list[1].kwargs["purpose"] == "list_filter"
    finally:
        app.dependency_overrides.clear()


def test_update_syllabus_enforces_edit_weights_and_writes_ctdt_db():
    app.dependency_overrides[get_current_user] = lambda: _lecturer_ctx("gv_cntt_01", "CNTT")
    client = TestClient(app)
    try:
        # 422 when assessment weights do not sum to 100 (DB untouched)
        with patch("ctdt_api.main.db.execute") as mock_exec:
            bad_weights = client.put(
                "/api/syllabi/DC-CNTT-001",
                json={
                    "assessments": [
                        {"name": "Midterm", "weight": 30, "description": ""},
                        {"name": "Final", "weight": 50, "description": ""},
                    ]
                },
            )
        assert bad_weights.status_code == 422
        assert not mock_exec.called

        # 403 when cross-department edit is denied (DB untouched)
        deny_dec = AuthzDecision("deny", "Cannot edit other department.", "cedar", 0.5, 1.1)
        with (
            patch("ctdt_api.main.db.fetch_one", return_value={"id": "DC-TOAN-001"}),
            patch("ctdt_api.main.decision_client.authorize", return_value=deny_dec),
            patch("ctdt_api.main.db.execute") as mock_exec,
        ):
            forbidden = client.put("/api/syllabi/DC-TOAN-001", json={"ten": "Blocked"})
        assert forbidden.status_code == 403
        assert not mock_exec.called

        # 200 when edit is allowed and payload is valid
        allow_dec = AuthzDecision("allow", "Same department.", "opa", 0.8, 1.5)
        updated_row = {**_sample_row("DC-CNTT-001", "CNTT"), "ten": "Updated Syllabus", "credits": 4}
        with (
            patch(
                "ctdt_api.main.db.fetch_one",
                side_effect=[{"id": "DC-CNTT-001"}, updated_row],
            ),
            patch("ctdt_api.main.decision_client.authorize", return_value=allow_dec),
            patch("ctdt_api.main.db.execute", return_value=1) as mock_exec,
        ):
            ok = client.put(
                "/api/syllabi/DC-CNTT-001",
                json={
                    "ten": "Updated Syllabus",
                    "credits": 4,
                    "assessments": [
                        {"name": "Midterm", "weight": 40, "description": ""},
                        {"name": "Final", "weight": 60, "description": ""},
                    ],
                },
            )
        assert ok.status_code == 200
        assert mock_exec.call_count == 1
        assert ok.json()["ten"] == "Updated Syllabus"
        assert ok.json()["credits"] == 4
        assert ok.json()["can_edit"] is True
        assert ok.json()["authz"]["engine"] == "opa"
    finally:
        app.dependency_overrides.clear()


def test_decision_api_client_fail_closed_on_errors():
    # 503 upstream -> 503 fail-closed
    api = DecisionApiClient(base_url="http://mock-decision:8000")
    api.client = httpx.Client(
        transport=httpx.MockTransport(lambda _req: httpx.Response(503, json={"detail": "down"}))
    )
    with pytest.raises(HTTPException) as exc_503:
        api.authorize(bearer_token="tok", action="view", resource_type="syllabus", resource_id="DC-CNTT-001")
    assert exc_503.value.status_code == 503

    # Timeout -> 503 fail-closed
    def raise_timeout(req: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timeout", request=req)

    api.client = httpx.Client(transport=httpx.MockTransport(raise_timeout))
    with pytest.raises(HTTPException) as exc_timeout:
        api.authorize(bearer_token="tok", action="view", resource_type="syllabus", resource_id="DC-CNTT-001")
    assert exc_timeout.value.status_code == 503

    # 401 -> 401
    api.client = httpx.Client(
        transport=httpx.MockTransport(lambda _req: httpx.Response(401, json={"detail": "expired"}))
    )
    with pytest.raises(HTTPException) as exc_401:
        api.authorize(bearer_token="tok", action="view", resource_type="syllabus", resource_id="DC-CNTT-001")
    assert exc_401.value.status_code == 401

    # Invalid decision payload -> 503 fail-closed
    api.client = httpx.Client(
        transport=httpx.MockTransport(lambda _req: httpx.Response(200, json={"decision": "maybe"}))
    )
    with pytest.raises(HTTPException) as exc_bad:
        api.authorize(bearer_token="tok", action="view", resource_type="syllabus", resource_id="DC-CNTT-001")
    assert exc_bad.value.status_code == 503

    # Valid allow response + purpose forwarding
    captured_payloads = []

    def capture_allow(req: httpx.Request) -> httpx.Response:
        import json as _json

        captured_payloads.append(_json.loads(req.content.decode("utf-8")))
        return httpx.Response(
            200,
            json={
                "decision": "allow",
                "reason": "ok",
                "engine": "cedar",
                "latency_ms": 0.4,
                "end_to_end_ms": 1.2,
            },
        )

    api.client = httpx.Client(transport=httpx.MockTransport(capture_allow))
    dec = api.authorize(
        bearer_token="tok",
        action="view",
        resource_type="syllabus",
        resource_id="DC-CNTT-001",
        purpose="list_filter",
    )
    assert dec.decision == "allow"
    assert dec.engine == "cedar"
    assert dec.latency_ms == 0.4
    assert captured_payloads == [
        {
            "action": "view",
            "resource": {"type": "syllabus", "id": "DC-CNTT-001"},
            "purpose": "list_filter",
        }
    ]


def test_catalog_respects_lab_mode_and_department_extraction(monkeypatch):
    assert _extract_department({"khoa": "CNTT"}) == "CNTT"
    assert _extract_department({"groups": ["/KHOA_TOAN"]}) == "TOAN"
    assert _extract_department({}) is None

    app.dependency_overrides[get_current_user] = lambda: _lecturer_ctx("gv_cntt_01", "CNTT")
    client = TestClient(app)
    try:
        monkeypatch.setenv("LAB_MODE", "false")
        assert client.get("/api/lab/catalog").status_code == 404

        monkeypatch.setenv("LAB_MODE", "true")
        with patch(
            "ctdt_api.main.db.fetch_all",
            return_value=[{"id": "DC-CNTT-001", "ten": "ATTT", "khoa": "CNTT"}],
        ):
            resp = client.get("/api/lab/catalog")
        assert resp.status_code == 200
        assert resp.json() == {"syllabi": [{"id": "DC-CNTT-001", "ten": "ATTT", "khoa": "CNTT"}]}
    finally:
        app.dependency_overrides.clear()
