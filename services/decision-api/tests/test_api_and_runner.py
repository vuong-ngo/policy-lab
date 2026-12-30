import json
import logging
import os
from unittest.mock import patch

import httpx
import pytest
from fastapi.testclient import TestClient

from app.audit import AuditLogger
from app.engines.engine_keycloak import EngineKeycloak
from app.errors import EngineUnavailableError
from app.main import app
from tools.runner.benchmark import extract_valid_sample, load_cases, prepare_benchmark_cases

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))


def test_keycloak_503_and_timeout_raise_engine_unavailable():
    """#3: EngineKeycloak ném EngineUnavailableError và /authorize trả 503 chuẩn ENGINE_UNAVAILABLE."""
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(503, json={"error": "upstream down"})

    engine = EngineKeycloak(keycloak_url="http://mock-kc:8080")
    engine.client = httpx.Client(transport=httpx.MockTransport(handler))

    with pytest.raises(EngineUnavailableError) as exc_info:
        engine.authorize("sv_01", "view", "course", "LMS-ATTT01")
    assert exc_info.value.engine == "keycloak"

    def timeout_handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timed out", request=request)

    engine.client = httpx.Client(transport=httpx.MockTransport(timeout_handler))
    with pytest.raises(EngineUnavailableError) as exc_info_to:
        engine.authorize("sv_01", "view", "course", "LMS-ATTT01")
    assert exc_info_to.value.engine == "keycloak"


def test_authorize_endpoint_logs_error_and_returns_503_for_keycloak(tmp_path):
    """#3 + #4: Khi EngineKeycloak lỗi, /authorize ghi log decision='error' và trả 503 ENGINE_UNAVAILABLE."""
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(503, text="Service Unavailable")

    mock_kc_client = httpx.Client(transport=httpx.MockTransport(handler))
    log_file = tmp_path / "audit.jsonl"
    test_logger = AuditLogger(log_path=str(log_file))

    from app.decision_core import decision_core

    with (
        patch.object(decision_core.engine_keycloak, "client", mock_kc_client),
        patch.object(decision_core, "audit_logger", test_logger),
        patch("app.decision_core.fetch_facts", return_value={"user": None, "resource": None}),
        patch("app.audit.db.execute") as mock_db_exec,
    ):
        decision_core.engine_keycloak.token_cache.clear()
        client = TestClient(app, raise_server_exceptions=False)
        resp = client.post(
            "/authorize",
            json={
                "subject": "sv_01",
                "action": "view",
                "resource": {"type": "course", "id": "LMS-ATTT01"},
                "engine": "keycloak",
            },
        )

    assert resp.status_code == 503
    body = resp.json()
    assert body["decision"] == "error"
    assert body["allow"] is False
    assert body["reason_code"] == "ENGINE_UNAVAILABLE"
    assert body["engine"] == "keycloak"

    # Kiểm tra db.execute nhận decision='error' và JSONL có dòng 'error'
    assert mock_db_exec.called
    assert "error" in mock_db_exec.call_args[0][1]
    entries = [json.loads(line) for line in log_file.read_text(encoding="utf-8").splitlines()]
    assert len(entries) == 1
    assert entries[0]["decision"] == "error"
    assert entries[0]["engine"] == "keycloak"


def test_audit_logger_warns_on_db_failure_and_schema_allows_error(tmp_path, caplog):
    """#4: Schema/migration cho phép 'error' và AuditLogger ghi warning rõ khi DB lỗi."""
    schema_sql = open(os.path.join(ROOT_DIR, "services", "postgres", "schema.sql"), encoding="utf-8").read()
    migration_sql = open(
        os.path.join(ROOT_DIR, "services", "postgres", "migrations", "001_decision_log_allow_error.sql"),
        encoding="utf-8",
    ).read()
    assert "CHECK (decision IN ('allow', 'deny', 'error'))" in schema_sql
    assert "CHECK (decision IN ('allow', 'deny', 'error'))" in migration_sql

    audit = AuditLogger(log_path=str(tmp_path / "audit.jsonl"))
    with patch("app.audit.db.execute", side_effect=RuntimeError("db down")):
        with caplog.at_level(logging.WARNING, logger="api.audit"):
            audit.log(
                subject="sv_01",
                action="view",
                resource_type="course",
                resource_id="LMS-ATTT01",
                decision="error",
                reason="ENGINE_UNAVAILABLE: timeout",
                engine="keycloak",
                latency_ms=0.0,
            )

    assert any("DB write failed" in rec.message for rec in caplog.records)


def test_benchmark_excludes_khach_la_and_error_or_zero_samples():
    """#6: benchmark.py loại khach_la (LM09) và lọc mẫu lỗi / <= 0 ms."""
    cases = load_cases(os.path.join(ROOT_DIR, "data", "cases.yaml"))
    valid, excluded = prepare_benchmark_cases(cases)
    assert [c["id"] for c in excluded] == ["LM09"]
    assert all(c["subject"] != "khach_la" for c in valid)
    assert len(valid) == len(cases) - 1

    assert extract_valid_sample(503, {"decision": "error"}) == ("error", None, None)
    assert extract_valid_sample(200, {"decision": "error", "latency_ms": 1.0}) == ("error", None, None)
    assert extract_valid_sample(200, {"decision": "deny", "latency_ms": 0.0}) == ("zero", None, None)
    assert extract_valid_sample(
        200, {"decision": "allow", "latency_ms": 2.5, "end_to_end_ms": 3.1}
    ) == ("ok", 2.5, 3.1)


def test_lab_engine_switch_blocks_student_and_allows_lecturer(monkeypatch):
    """#7: Chỉ giảng viên hoặc X-Lab-Admin-Key mới được đổi /api/lab/engine."""
    from app.auth import AuthContext, get_current_user

    monkeypatch.setenv("LAB_ADMIN_KEY", "test-only")
    client = TestClient(app)

    student = AuthContext(subject="sv_01", roles=["sinh_vien"], khoa="CNTT", token="t")
    app.dependency_overrides[get_current_user] = lambda: student
    try:
        with patch("app.routers.lab.db.fetch_one", return_value={"role": "sinh_vien"}):
            denied = client.post("/api/lab/engine", json={"engine": "cedar"})
        assert denied.status_code == 403

        # Admin key vẫn đổi được
        allowed_admin = client.post(
            "/api/lab/engine",
            json={"engine": "cedar"},
            headers={"X-Lab-Admin-Key": os.environ["LAB_ADMIN_KEY"]},
        )
        assert allowed_admin.status_code == 200
        assert allowed_admin.json() == {"engine": "cedar"}

        lecturer = AuthContext(subject="gv_cntt_01", roles=["giang_vien"], khoa="CNTT", token="t")
        app.dependency_overrides[get_current_user] = lambda: lecturer
        allowed_gv = client.post("/api/lab/engine", json={"engine": "opa"})
        assert allowed_gv.status_code == 200
        assert allowed_gv.json() == {"engine": "opa"}
    finally:
        app.dependency_overrides.clear()


def test_authorize_blocked_when_lab_mode_false_but_api_authorize_unchanged(monkeypatch):
    """Audit #1: POST /authorize trả 404 khi LAB_MODE=false, hoạt động bình thường khi LAB_MODE=true; /api/authorize không đổi."""
    from app.auth import AuthContext, get_current_user
    from app.decision_core import decision_core

    client = TestClient(app)
    payload = {
        "subject": "gv_cntt_01",
        "action": "edit",
        "resource": {"type": "syllabus", "id": "DC-CNTT-001"},
        "engine": "opa",
    }
    mock_result = {
        "decision": "allow",
        "reason": "Hợp lệ / Cho phép truy cập",
        "engine": "opa",
        "latency_ms": 1.2,
        "end_to_end_ms": 2.3,
    }

    monkeypatch.setenv("LAB_MODE", "false")
    resp_off = client.post("/authorize", json=payload)
    assert resp_off.status_code == 404

    # /api/authorize (Moodle PEP) vẫn hoạt động khi LAB_MODE=false
    user = AuthContext(subject="gv_cntt_01", roles=["giang_vien"], khoa="CNTT", token="t")
    app.dependency_overrides[get_current_user] = lambda: user
    try:
        with (
            patch.object(decision_core, "decide", return_value=mock_result),
            patch.object(decision_core.audit_logger, "log"),
        ):
            resp_moodle = client.post(
                "/api/authorize",
                json={"action": "view", "resource": {"type": "course", "id": "LMS-ATTT01"}, "engine": "opa"},
            )
        assert resp_moodle.status_code == 200
        assert resp_moodle.json()["decision"] == "allow"
    finally:
        app.dependency_overrides.clear()

    # Khi LAB_MODE=true thì /authorize chạy bình thường như cũ
    monkeypatch.setenv("LAB_MODE", "true")
    with patch.object(decision_core, "decide", return_value=mock_result):
        resp_on = client.post("/authorize", json=payload)
    assert resp_on.status_code == 200
    assert resp_on.json()["decision"] == "allow"


def test_get_course_can_edit_uses_decision_core():
    """Audit #2: GET /api/courses/{id} tính can_edit qua decision_core thay vì query trực tiếp course_instructor."""
    from app.auth import AuthContext, get_current_user
    from app.decision_core import decision_core

    user = AuthContext(subject="gv_cntt_01", roles=["giang_vien"], khoa="CNTT", token="tok")
    app.dependency_overrides[get_current_user] = lambda: user
    client = TestClient(app)

    view_dec = {
        "decision": "allow",
        "reason": "Hợp lệ",
        "engine": "keycloak",
        "latency_ms": 3.0,
        "end_to_end_ms": 4.0,
    }
    edit_dec = {
        "decision": "deny",
        "reason": "Không thuộc danh sách giảng viên phụ trách khóa học",
        "engine": "keycloak",
        "latency_ms": 2.0,
        "end_to_end_ms": 3.0,
    }
    course_row = {
        "id": "LMS-ATTT01",
        "ten": "An toàn thông tin",
        "noi_dung": "Nội dung",
        "updated_by": None,
        "updated_at": None,
    }

    try:
        with (
            patch("app.routers.courses.enforce_resource_access", return_value=view_dec),
            patch("app.routers.courses.db.fetch_one", return_value=course_row),
            patch("app.routers.courses.log_allowed_request", return_value=5.0),
            patch.object(decision_core, "decide", return_value=edit_dec) as mock_decide,
        ):
            resp = client.get("/api/courses/LMS-ATTT01", headers={"X-Auth-Engine": "keycloak"})

        assert resp.status_code == 200
        assert resp.json()["can_edit"] is False
        mock_decide.assert_called_once_with(
            subject="gv_cntt_01",
            action="edit",
            resource_type="course",
            resource_id="LMS-ATTT01",
            engine="keycloak",
            bearer_token="tok",
            source="app",
            purpose="list_filter",
        )
    finally:
        app.dependency_overrides.clear()


def test_get_me_returns_active_runtime_engine(monkeypatch):
    """Audit #3: GET /api/me trả default_engine phản ánh engine đang hoạt động ở runtime."""
    from app.auth import AuthContext, get_current_user
    from app.pep import get_active_engine, set_active_engine

    monkeypatch.setenv("AUTH_ENGINE", "opa")
    prev_engine = get_active_engine()
    set_active_engine("cedar")

    user = AuthContext(subject="gv_cntt_01", roles=["giang_vien"], khoa="CNTT", token="tok")
    app.dependency_overrides[get_current_user] = lambda: user
    client = TestClient(app)

    try:
        with (
            patch(
                "app.routers.me.db.fetch_one",
                return_value={
                    "username": "gv_cntt_01",
                    "ho_ten": "Giảng viên CNTT 01",
                    "role": "giang_vien",
                    "khoa_ma": "CNTT",
                    "khoa_ten": "Khoa CNTT",
                },
            ),
            patch("app.routers.me.db.fetch_all", return_value=[]),
        ):
            resp = client.get("/api/me")

        assert resp.status_code == 200
        assert resp.json()["default_engine"] == "cedar"
    finally:
        set_active_engine(prev_engine)
        app.dependency_overrides.clear()


def test_keycloak_admin_auth_refreshes_on_401_and_retries_timeout():
    """Audit #9: _KeycloakAdminAuth tự làm mới token khi gặp 401 và thử lại 3 lần khi gặp timeout."""
    from services.keycloak.sync_keycloak import _KeycloakAdminAuth

    # 1) Tự làm mới token khi gặp 401
    auth = _KeycloakAdminAuth("http://mock-kc:8080", "admin", "secret")
    tokens = iter(["tok-1", "tok-2"])
    seen_auth_headers = []

    def api_handler(request: httpx.Request) -> httpx.Response:
        seen_auth_headers.append(request.headers.get("Authorization"))
        if len(seen_auth_headers) == 1:
            return httpx.Response(401, json={"error": "invalid_token"})
        return httpx.Response(200, json={"ok": True})

    with patch.object(auth, "_fetch_token", side_effect=lambda: next(tokens)):
        with httpx.Client(transport=httpx.MockTransport(api_handler), auth=auth) as client:
            resp = client.get("http://mock-kc:8080/admin/realms/k6-lab/clients")

    assert resp.status_code == 200
    assert seen_auth_headers == ["Bearer tok-1", "Bearer tok-2"]

    # 2) Thử lại 3 lần khi gặp timeout lúc xin token
    attempts = {"count": 0}

    def flaky_token_handler(request: httpx.Request) -> httpx.Response:
        attempts["count"] += 1
        if attempts["count"] < 3:
            raise httpx.ReadTimeout("timed out", request=request)
        return httpx.Response(200, json={"access_token": "tok-fresh"})

    real_client_cls = httpx.Client
    with (
        patch("services.keycloak.sync_keycloak.time.sleep") as mock_sleep,
        patch(
            "services.keycloak.sync_keycloak.httpx.Client",
            side_effect=lambda *a, **kw: real_client_cls(transport=httpx.MockTransport(flaky_token_handler)),
        ),
    ):
        tok = auth._fetch_token()

    assert tok == "tok-fresh"
    assert attempts["count"] == 3
    assert mock_sleep.call_count == 2


def test_lab_control_page_and_engine_switch(monkeypatch):
    """Standalone /lab control page switches active engine when LAB_MODE=true and returns 404 when LAB_MODE=false."""
    from app.pep import get_active_engine, set_active_engine

    client = TestClient(app)
    prev_engine = get_active_engine()
    try:
        monkeypatch.setenv("LAB_MODE", "false")
        assert client.get("/lab").status_code == 404
        assert client.get("/lab/status").status_code == 404
        assert client.post("/lab/engine", json={"engine": "cedar"}).status_code == 404

        monkeypatch.setenv("LAB_MODE", "true")
        monkeypatch.setenv("CTDT_PORT", "18082")
        monkeypatch.setenv("MOODLE_PORT", "18081")
        monkeypatch.setenv("GRAFANA_PORT", "13000")
        monkeypatch.setenv("KEYCLOAK_PORT", "18080")
        page = client.get("/lab")
        assert page.status_code == 200
        assert "Authorization Engine Control" in page.text
        assert "http://localhost:18082" in page.text
        assert "http://localhost:18081" in page.text
        assert "http://localhost:13000" in page.text
        assert "http://localhost:18080" in page.text

        cross_site = client.post(
            "/lab/engine",
            json={"engine": "cedar"},
            headers={"Sec-Fetch-Site": "cross-site"},
        )
        assert cross_site.status_code == 403

        switched = client.post("/lab/engine", json={"engine": "cedar"})
        assert switched.status_code == 200
        assert switched.json() == {"engine": "cedar"}
        assert client.get("/lab/status").json()["engine"] == "cedar"

        invalid = client.post("/lab/engine", json={"engine": "unknown"})
        assert invalid.status_code == 400
    finally:
        set_active_engine(prev_engine)


def test_health_reports_active_runtime_engine(monkeypatch):
    """GET /health reports the live active engine rather than stale AUTH_ENGINE env."""
    from app.pep import get_active_engine, set_active_engine

    monkeypatch.setenv("AUTH_ENGINE", "opa")
    prev_engine = get_active_engine()
    set_active_engine("cedar")
    try:
        with patch("app.main.db.fetch_one", return_value={"ok": 1}):
            resp = TestClient(app).get("/health")
        assert resp.status_code == 200
        assert resp.json()["default_engine"] == "cedar"
    finally:
        set_active_engine(prev_engine)


def test_api_authorize_forwards_purpose_for_list_filter():
    """POST /api/authorize defaults purpose to 'app' and forwards explicit 'list_filter' to DecisionCore and AuditLogger."""
    from app.auth import AuthContext, get_current_user
    from app.decision_core import decision_core

    mock_result = {
        "decision": "allow",
        "reason": "Allowed",
        "engine": "opa",
        "latency_ms": 1.0,
        "end_to_end_ms": 1.5,
    }
    user = AuthContext(subject="gv_cntt_01", roles=["giang_vien"], khoa="CNTT", token="tok")
    app.dependency_overrides[get_current_user] = lambda: user
    client = TestClient(app)
    try:
        with (
            patch.object(decision_core, "decide", return_value=mock_result) as mock_decide,
            patch.object(decision_core.audit_logger, "log") as mock_log,
        ):
            r_default = client.post(
                "/api/authorize",
                json={"action": "view", "resource": {"type": "syllabus", "id": "DC-CNTT-001"}},
            )
            assert r_default.status_code == 200
            assert mock_decide.call_args.kwargs["purpose"] == "app"
            assert mock_log.call_args.kwargs["purpose"] == "app"

            r_filter = client.post(
                "/api/authorize",
                json={
                    "action": "view",
                    "resource": {"type": "syllabus", "id": "DC-CNTT-001"},
                    "purpose": "list_filter",
                },
            )
            assert r_filter.status_code == 200
            assert mock_decide.call_args.kwargs["purpose"] == "list_filter"
            assert mock_log.call_args.kwargs["purpose"] == "list_filter"
    finally:
        app.dependency_overrides.clear()


def test_opa_engine_fail_closed_on_4xx_5xx_and_invalid_body():
    """EngineOPA raises EngineUnavailableError on non-200 HTTP and malformed/non-bool results."""
    from app.engines.engine_opa import EngineOPA

    opa = EngineOPA(opa_url="http://mock-opa:8181/v1/data/authz/allow")
    facts = {"user": None, "resource": None}

    for resp in (
        httpx.Response(404, json={"code": "resource_not_found"}),
        httpx.Response(503, text="unavailable"),
        httpx.Response(200, json={}),
        httpx.Response(200, json={"result": "yes"}),
    ):
        opa.client = httpx.Client(transport=httpx.MockTransport(lambda _req, r=resp: r))
        with pytest.raises(EngineUnavailableError) as exc_info:
            opa.authorize("gv_cntt_01", "view", "syllabus", "DC-CNTT-001", facts)
        assert exc_info.value.engine == "opa"

    opa.client = httpx.Client(
        transport=httpx.MockTransport(lambda _req: httpx.Response(200, json={"result": True}))
    )
    decision, _ = opa.authorize("gv_cntt_01", "view", "syllabus", "DC-CNTT-001", facts)
    assert decision == "allow"

    opa.client = httpx.Client(
        transport=httpx.MockTransport(lambda _req: httpx.Response(200, json={"result": False}))
    )
    decision, _ = opa.authorize("gv_cntt_01", "view", "syllabus", "DC-TOAN-001", facts)
    assert decision == "deny"


def test_reason_helper_distinguishes_secondary_dept_view_and_edit():
    """ReasonHelper returns action-specific Vietnamese reason for CT06 (edit) vs EX07 (view)."""
    from app.reason_helper import ReasonHelper

    helper = ReasonHelper()
    facts = {
        "user": {"username": "gv_kiem_2khoa", "role": "giang_vien", "khoa": "CNTT", "khoa_phu": ["TOAN"]},
        "resource": {"id": "DC-TOAN-001", "khoa": "TOAN"},
    }
    edit_reason = helper.evaluate_reason("gv_kiem_2khoa", "edit", "syllabus", "DC-TOAN-001", "deny", facts)
    view_reason = helper.evaluate_reason("gv_kiem_2khoa", "view", "syllabus", "DC-TOAN-001", "deny", facts)
    assert "chỉnh sửa" in edit_reason
    assert "xem" in view_reason
    assert "chỉnh sửa" not in view_reason
