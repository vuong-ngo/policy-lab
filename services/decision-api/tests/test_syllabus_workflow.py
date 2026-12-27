import copy
import datetime
import json
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.auth import AuthContext, get_current_user
from app.engines.engine_cedar import EngineCedar
from app.engines.engine_keycloak import EngineKeycloak
from app.main import app


def _make_store():
    now = datetime.datetime(2026, 12, 28, 0, 0, tzinfo=datetime.timezone.utc)
    return {
        "DC-CNTT-001": {
            "id": "DC-CNTT-001",
            "khoa": "CNTT",
            "khoa_ten": "Khoa Công nghệ Thông tin",
            "ten": "Đề cương An toàn thông tin",
            "noi_dung": "Nội dung CNTT",
            "credits": 3,
            "semester": "HK1 2026-2027",
            "prerequisite": "Mạng máy tính",
            "objectives": "Mục tiêu CNTT",
            "clos": [{"code": "CLO1", "description": "Mô tả CLO1"}],
            "weekly_plan": [{"week": 1, "topic": "Tuần 1", "activities": "Bài giảng"}],
            "assessments": [{"name": "Cuối kỳ", "weight": 100, "description": "Thi"}],
            "status": "draft",
            "version": 1,
            "submitted_by": None,
            "submitted_at": None,
            "approved_by": None,
            "approved_at": None,
            "rejected_by": None,
            "rejected_at": None,
            "reject_reason": "",
            "revision_doc_no": "",
            "revision_reason": "",
            "revision_semester": "",
            "updated_by": "gv_cntt_01",
            "updated_at": now,
        },
        "DC-TOAN-001": {
            "id": "DC-TOAN-001",
            "khoa": "TOAN",
            "khoa_ten": "Khoa Toán - Tin",
            "ten": "Đề cương Giải tích",
            "noi_dung": "Nội dung Toán",
            "credits": 4,
            "semester": "HK1 2026-2027",
            "prerequisite": "Không có",
            "objectives": "Mục tiêu Toán",
            "clos": [],
            "weekly_plan": [],
            "assessments": [],
            "status": "draft",
            "version": 1,
            "submitted_by": None,
            "submitted_at": None,
            "approved_by": None,
            "approved_at": None,
            "rejected_by": None,
            "rejected_at": None,
            "reject_reason": "",
            "revision_doc_no": "",
            "revision_reason": "",
            "revision_semester": "",
            "updated_by": "gv_toan_01",
            "updated_at": now,
        },
    }


USERS = {
    "gv_cntt_01": {"role": "giang_vien", "khoa": "CNTT"},
    "gv_toan_01": {"role": "giang_vien", "khoa": "TOAN"},
    "truong_khoa_cntt": {"role": "truong_khoa", "khoa": "CNTT"},
    "truong_khoa_toan": {"role": "truong_khoa", "khoa": "TOAN"},
    "sv_01": {"role": "sinh_vien", "khoa": "CNTT"},
}


class _FakeWorkflowDB:
    def __init__(self):
        self.store = _make_store()
        self.versions = []
        self.execute_calls = 0

    def fetch_all(self, query, params=()):
        if "FROM syllabus_version" in query:
            sid = params[0]
            return [copy.deepcopy(v) for v in reversed(self.versions) if v["syllabus_id"] == sid]
        return [copy.deepcopy(self.store[k]) for k in sorted(self.store)]

    def fetch_one(self, query, params=()):
        if not params:
            return None
        row = self.store.get(params[0])
        return copy.deepcopy(row) if row else None

    def execute(self, query, params=()):
        self.execute_calls += 1
        now = datetime.datetime(2026, 12, 28, 1, 0, tzinfo=datetime.timezone.utc)
        if "INSERT INTO syllabus_version" in query:
            sid, ver, snap, doc_no, reason, sem, by = params
            self.versions.append(
                {
                    "id": len(self.versions) + 1,
                    "syllabus_id": sid,
                    "version": ver,
                    "snapshot_json": json.loads(snap),
                    "revision_doc_no": doc_no,
                    "revision_reason": reason,
                    "revision_semester": sem,
                    "revised_by": by,
                    "revised_at": now,
                }
            )
            return 1

        sid = params[-1]
        row = self.store[sid]
        if "status = 'pending'" in query:
            row["status"] = "pending"
            row["submitted_by"] = params[0]
            row["submitted_at"] = now
            row["updated_by"] = params[1]
            row["updated_at"] = now
        elif "status = 'approved'" in query:
            row["status"] = "approved"
            row["approved_by"] = params[0]
            row["approved_at"] = now
            row["reject_reason"] = ""
            row["updated_by"] = params[1]
            row["updated_at"] = now
        elif "reject_reason = %s" in query:
            row["status"] = "draft"
            row["rejected_by"] = params[0]
            row["rejected_at"] = now
            row["reject_reason"] = params[1]
            row["updated_by"] = params[2]
            row["updated_at"] = now
        elif "version = version + 1" in query:
            row["status"] = "draft"
            row["version"] += 1
            row["revision_doc_no"] = params[0]
            row["revision_reason"] = params[1]
            row["revision_semester"] = params[2]
            row["semester"] = params[3]
            row["updated_by"] = params[4]
            row["updated_at"] = now
        return 1


def _make_decider(fake_db: _FakeWorkflowDB):
    def decide(subject, action, resource_type, resource_id, engine, **_kwargs):
        user = USERS.get(subject)
        res = fake_db.store.get(resource_id)
        allow = False
        if user and res and resource_type == "syllabus" and user["khoa"] == res["khoa"]:
            role = user["role"]
            status = res["status"]
            if action == "view" and role in ("giang_vien", "truong_khoa"):
                allow = True
            elif action in ("edit", "submit") and role == "giang_vien" and status == "draft":
                allow = True
            elif action in ("approve", "reject") and role == "truong_khoa" and status == "pending":
                allow = True
            elif action == "revise" and role == "truong_khoa" and status == "approved":
                allow = True
        return {
            "decision": "allow" if allow else "deny",
            "reason": "Allowed" if allow else "Denied",
            "engine": engine,
            "latency_ms": 1.0,
            "end_to_end_ms": 1.5,
        }

    return decide


def _as_user(username: str):
    info = USERS[username]
    ctx = AuthContext(subject=username, roles=[info["role"]], khoa=info["khoa"], token="tok")
    app.dependency_overrides[get_current_user] = lambda: ctx
    return TestClient(app)


def test_full_syllabus_workflow_lifecycle_and_version_history():
    fake_db = _FakeWorkflowDB()
    decider = _make_decider(fake_db)

    try:
        with (
            patch("app.routers.syllabi.db", fake_db),
            patch("app.pep.db", fake_db),
            patch("app.routers.syllabi.decision_core.decide", side_effect=decider),
            patch("app.pep.decision_core.decide", side_effect=decider),
            patch("app.pep.decision_core.audit_logger.log"),
        ):
            # 1. Draft: lecturer can edit & submit, cannot approve/revise
            gv_client = _as_user("gv_cntt_01")
            r_get = gv_client.get("/api/syllabi/DC-CNTT-001")
            assert r_get.status_code == 200
            d = r_get.json()
            assert d["status"] == "draft"
            assert d["version"] == 1
            assert (d["can_edit"], d["can_submit"], d["can_approve"], d["can_revise"]) == (
                True, True, False, False
            )

            # 2. Submit: draft -> pending
            r_sub = gv_client.post("/api/syllabi/DC-CNTT-001/submit")
            assert r_sub.status_code == 200
            assert r_sub.json()["status"] == "pending"
            assert r_sub.json()["can_edit"] is False
            assert r_sub.json()["can_submit"] is False

            # 3. Reject without reason -> 422; with reason -> draft
            tk_client = _as_user("truong_khoa_cntt")
            r_rej_bad = tk_client.post("/api/syllabi/DC-CNTT-001/reject", json={"reason": "   "})
            assert r_rej_bad.status_code == 422

            r_rej = tk_client.post(
                "/api/syllabi/DC-CNTT-001/reject",
                json={"reason": "Thiếu chuẩn đầu ra CLO3"},
            )
            assert r_rej.status_code == 200
            assert r_rej.json()["status"] == "draft"
            assert r_rej.json()["reject_reason"] == "Thiếu chuẩn đầu ra CLO3"

            # 4. Re-submit -> pending, then approve -> approved
            gv_client = _as_user("gv_cntt_01")
            assert gv_client.post("/api/syllabi/DC-CNTT-001/submit").status_code == 200

            tk_client = _as_user("truong_khoa_cntt")
            r_app = tk_client.post("/api/syllabi/DC-CNTT-001/approve")
            assert r_app.status_code == 200
            assert r_app.json()["status"] == "approved"
            assert r_app.json()["can_revise"] is True
            assert r_app.json()["can_approve"] is False

            # 5. Revise missing fields -> 422; valid -> version 2, draft, snapshot saved
            r_rev_bad = tk_client.post(
                "/api/syllabi/DC-CNTT-001/revise",
                json={"doc_no": "", "reason": "Cập nhật", "semester": "HK2 2026-2027"},
            )
            assert r_rev_bad.status_code == 422

            r_rev = tk_client.post(
                "/api/syllabi/DC-CNTT-001/revise",
                json={
                    "doc_no": "CV-123/CNTT",
                    "reason": "Cập nhật chuẩn đầu ra",
                    "semester": "HK2 2026-2027",
                },
            )
            assert r_rev.status_code == 200
            rev_body = r_rev.json()
            assert rev_body["status"] == "draft"
            assert rev_body["version"] == 2
            assert rev_body["revision_doc_no"] == "CV-123/CNTT"
            assert rev_body["semester"] == "HK2 2026-2027"

            r_vers = tk_client.get("/api/syllabi/DC-CNTT-001/versions")
            assert r_vers.status_code == 200
            items = r_vers.json()["items"]
            assert len(items) == 1
            assert items[0]["version"] == 1
            assert items[0]["snapshot_json"]["status"] == "approved"
            assert items[0]["revision_doc_no"] == "CV-123/CNTT"
    finally:
        app.dependency_overrides.clear()


def test_workflow_enforces_403_without_modifying_database():
    fake_db = _FakeWorkflowDB()
    decider = _make_decider(fake_db)

    try:
        with (
            patch("app.routers.syllabi.db", fake_db),
            patch("app.pep.db", fake_db),
            patch("app.routers.syllabi.decision_core.decide", side_effect=decider),
            patch("app.pep.decision_core.decide", side_effect=decider),
            patch("app.pep.decision_core.audit_logger.log"),
        ):
            # Department head cannot edit/submit draft or approve draft
            tk_client = _as_user("truong_khoa_cntt")
            assert tk_client.put("/api/syllabi/DC-CNTT-001", json={"credits": 4}).status_code == 403
            assert tk_client.post("/api/syllabi/DC-CNTT-001/submit").status_code == 403
            assert tk_client.post("/api/syllabi/DC-CNTT-001/approve").status_code == 403
            assert fake_db.execute_calls == 0

            # In pending: lecturer cannot edit or approve; cross-dept head cannot approve
            fake_db.store["DC-CNTT-001"]["status"] = "pending"
            gv_client = _as_user("gv_cntt_01")
            assert gv_client.put("/api/syllabi/DC-CNTT-001", json={"credits": 4}).status_code == 403
            assert gv_client.post("/api/syllabi/DC-CNTT-001/approve").status_code == 403

            tk_toan = _as_user("truong_khoa_toan")
            assert tk_toan.post("/api/syllabi/DC-CNTT-001/approve").status_code == 403
            assert fake_db.execute_calls == 0
    finally:
        app.dependency_overrides.clear()


def test_keycloak_scope_mapping_and_cedar_status_entity():
    assert EngineKeycloak.resolve_scope("view", "syllabus", {"resource": {"status": "pending"}}) == "view"
    assert EngineKeycloak.resolve_scope("edit", "syllabus", {"resource": {"status": "draft"}}) == "edit:draft"
    assert EngineKeycloak.resolve_scope("approve", "syllabus", {"resource": {"status": "pending"}}) == "approve:pending"
    assert EngineKeycloak.resolve_scope("revise", "syllabus", {"resource": {"status": "approved"}}) == "revise:approved"
    assert EngineKeycloak.resolve_scope("edit", "syllabus", {"resource": None}) is None
    assert EngineKeycloak.resolve_scope("edit", "course", {"resource": {"id": "LMS-ATTT01"}}) == "edit"

    entities = json.loads(
        EngineCedar.build_entities(
            "truong_khoa_cntt",
            "syllabus",
            "DC-CNTT-001",
            {
                "user": {"role": "truong_khoa", "khoa": "CNTT"},
                "resource": {"khoa": "CNTT", "status": "pending"},
            },
        )
    )
    syl = next(e for e in entities if e["uid"]["type"] == "Syllabus")
    assert syl["attrs"] == {"khoa": "CNTT", "status": "pending"}
