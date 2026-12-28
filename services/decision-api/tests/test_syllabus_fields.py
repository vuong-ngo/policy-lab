import copy
import datetime
import json
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.auth import AuthContext, get_current_user
from app.main import app


def _make_store():
    now = datetime.datetime(2026, 12, 27, 12, 0, tzinfo=datetime.timezone.utc)
    return {
        "DC-CNTT-001": {
            "id": "DC-CNTT-001",
            "khoa": "CNTT",
            "khoa_ten": "Khoa Công nghệ Thông tin",
            "ten": "Đề cương An toàn thông tin",
            "noi_dung": "Nội dung ban đầu CNTT",
            "credits": 3,
            "semester": "HK1 2026-2027",
            "prerequisite": "Mạng máy tính; Hệ điều hành",
            "objectives": "Mục tiêu ban đầu CNTT",
            "clos": [{"code": "CLO1", "description": "Mô tả CLO1"}],
            "weekly_plan": [{"week": 1, "topic": "Tuần 1", "activities": "Bài giảng"}],
            "assessments": [
                {"name": "Giữa kỳ", "weight": 40, "description": "Thi viết"},
                {"name": "Cuối kỳ", "weight": 60, "description": "Thi tổng hợp"},
            ],
            "updated_by": "gv_cntt_01",
            "updated_at": now,
        },
        "DC-TOAN-001": {
            "id": "DC-TOAN-001",
            "khoa": "TOAN",
            "khoa_ten": "Khoa Toán - Tin",
            "ten": "Đề cương Giải tích",
            "noi_dung": "Nội dung ban đầu Toán",
            "credits": 4,
            "semester": "HK1 2026-2027",
            "prerequisite": "Không có",
            "objectives": "Mục tiêu ban đầu Toán",
            "clos": [{"code": "CLO1", "description": "Giới hạn và đạo hàm"}],
            "weekly_plan": [{"week": 1, "topic": "Hàm số", "activities": "Bài tập"}],
            "assessments": [
                {"name": "Giữa kỳ", "weight": 30, "description": "Tự luận"},
                {"name": "Cuối kỳ", "weight": 70, "description": "Tự luận"},
            ],
            "updated_by": "gv_toan_01",
            "updated_at": now,
        },
    }


class _FakeSyllabusDB:
    def __init__(self):
        self.store = _make_store()
        self.execute_calls = 0

    def fetch_all(self, query, params=()):
        return [copy.deepcopy(self.store[k]) for k in sorted(self.store)]

    def fetch_one(self, query, params=()):
        if not params:
            return None
        row = self.store.get(params[0])
        return copy.deepcopy(row) if row else None

    def execute(self, query, params=()):
        self.execute_calls += 1
        syllabus_id = params[-1]
        row = self.store[syllabus_id]
        set_part = query.split("SET", 1)[1].split("WHERE", 1)[0]
        assignments = [part.strip() for part in set_part.split(",")]
        param_idx = 0
        for assignment in assignments:
            col = assignment.split("=", 1)[0].strip()
            if "NOW()" in assignment:
                row[col] = datetime.datetime(2026, 12, 27, 13, 0, tzinfo=datetime.timezone.utc)
                continue
            val = params[param_idx]
            param_idx += 1
            if "::jsonb" in assignment:
                target_key = "references" if col == "references_list" else col
                row[target_key] = json.loads(val)
            else:
                row[col] = val
        return 1


def _fake_decide(subject, action, resource_type, resource_id, engine, **_kwargs):
    allow = (
        subject == "gv_cntt_01"
        and resource_type == "syllabus"
        and (action == "view" or (action == "edit" and resource_id == "DC-CNTT-001"))
    )
    return {
        "decision": "allow" if allow else "deny",
        "reason": "Allowed" if allow else "Cross-department edit denied",
        "engine": engine,
        "latency_ms": 1.2,
        "end_to_end_ms": 2.0,
    }


def _run_with_lecturer(fake_db):
    lecturer = AuthContext(subject="gv_cntt_01", roles=["giang_vien"], khoa="CNTT", token="tok")
    app.dependency_overrides[get_current_user] = lambda: lecturer
    client = TestClient(app)
    return client


def test_update_and_get_structured_syllabus_fields():
    fake_db = _FakeSyllabusDB()
    client = _run_with_lecturer(fake_db)
    payload = {
        "credits": 4,
        "semester": "HK2 2026-2027",
        "prerequisite": "Mạng máy tính",
        "objectives": "Cập nhật mục tiêu học phần ATTT",
        "clos": [
            {"code": "CLO1", "description": "Hiểu nguyên lý bảo mật"},
            {"code": "CLO2", "description": "Triển khai chính sách truy cập"},
        ],
        "weekly_plan": [
            {"week": 1, "topic": "Tổng quan", "activities": "Bài giảng"},
            {"week": 2, "topic": "RBAC/ABAC", "activities": "Lab"},
        ],
        "assessments": [
            {"name": "Bài tập", "weight": 25, "description": "Lab tuần"},
            {"name": "Giữa kỳ", "weight": 25, "description": "Thi viết"},
            {"name": "Cuối kỳ", "weight": 50, "description": "Thi cuối kỳ"},
        ],
    }

    try:
        with (
            patch("app.routers.syllabi.db", fake_db),
            patch("app.pep.db", fake_db),
            patch("app.routers.syllabi.decision_core.decide", side_effect=_fake_decide),
            patch("app.pep.decision_core.decide", side_effect=_fake_decide),
            patch("app.pep.decision_core.audit_logger.log"),
        ):
            put_resp = client.put("/api/syllabi/DC-CNTT-001", json=payload)
            assert put_resp.status_code == 200
            put_data = put_resp.json()
            for key, expected in payload.items():
                assert put_data[key] == expected

            get_resp = client.get("/api/syllabi/DC-CNTT-001")
            assert get_resp.status_code == 200
            get_data = get_resp.json()
            for key, expected in payload.items():
                assert get_data[key] == expected

            list_resp = client.get("/api/syllabi")
            assert list_resp.status_code == 200
            item = next(x for x in list_resp.json()["items"] if x["id"] == "DC-CNTT-001")
            assert item["credits"] == 4
            assert item["assessments"] == payload["assessments"]
    finally:
        app.dependency_overrides.clear()


def test_legacy_update_keeps_existing_structured_fields():
    fake_db = _FakeSyllabusDB()
    before = copy.deepcopy(fake_db.store["DC-CNTT-001"])
    client = _run_with_lecturer(fake_db)

    try:
        with (
            patch("app.routers.syllabi.db", fake_db),
            patch("app.pep.db", fake_db),
            patch("app.pep.decision_core.decide", side_effect=_fake_decide),
            patch("app.pep.decision_core.audit_logger.log"),
        ):
            resp = client.put(
                "/api/syllabi/DC-CNTT-001",
                json={"ten": "Đề cương ATTT (cập nhật)", "noi_dung": "Nội dung mới"},
            )
            assert resp.status_code == 200
            body = resp.json()
            assert body["ten"] == "Đề cương ATTT (cập nhật)"
            assert body["noi_dung"] == "Nội dung mới"
            for field in ("credits", "semester", "prerequisite", "objectives", "clos", "weekly_plan", "assessments"):
                assert body[field] == before[field]
    finally:
        app.dependency_overrides.clear()


def test_invalid_assessment_weights_return_422_and_do_not_write():
    fake_db = _FakeSyllabusDB()
    before = copy.deepcopy(fake_db.store["DC-CNTT-001"])
    client = _run_with_lecturer(fake_db)

    try:
        with (
            patch("app.routers.syllabi.db", fake_db),
            patch("app.pep.db", fake_db),
            patch("app.pep.decision_core.decide", side_effect=_fake_decide),
            patch("app.pep.decision_core.audit_logger.log"),
        ):
            resp = client.put(
                "/api/syllabi/DC-CNTT-001",
                json={
                    "assessments": [
                        {"name": "Giữa kỳ", "weight": 30, "description": "Thi viết"},
                        {"name": "Cuối kỳ", "weight": 50, "description": "Thi cuối kỳ"},
                    ]
                },
            )
            assert resp.status_code == 422
            assert fake_db.execute_calls == 0
            assert fake_db.store["DC-CNTT-001"] == before
    finally:
        app.dependency_overrides.clear()


def test_cross_department_lecturer_edit_returns_403_and_does_not_modify_data():
    fake_db = _FakeSyllabusDB()
    before = copy.deepcopy(fake_db.store["DC-TOAN-001"])
    client = _run_with_lecturer(fake_db)

    try:
        with (
            patch("app.routers.syllabi.db", fake_db),
            patch("app.pep.db", fake_db),
            patch("app.pep.decision_core.decide", side_effect=_fake_decide),
            patch("app.pep.decision_core.audit_logger.log"),
        ):
            resp = client.put(
                "/api/syllabi/DC-TOAN-001",
                json={
                    "ten": "Sửa trái khoa",
                    "credits": 5,
                    "assessments": [{"name": "Cuối kỳ", "weight": 100, "description": "Thi"}],
                },
            )
            assert resp.status_code == 403
            assert fake_db.execute_calls == 0
            assert fake_db.store["DC-TOAN-001"] == before
    finally:
        app.dependency_overrides.clear()


def test_update_and_get_university_template_fields():
    fake_db = _FakeSyllabusDB()
    client = _run_with_lecturer(fake_db)
    payload = {
        "course_code": "CNTT301",
        "english_name": "Information Security",
        "knowledge_block": "Kiến thức chuyên ngành",
        "course_type": "elective",
        "degree_level": "Đại học",
        "major": "Công nghệ thông tin",
        "hours_theory": 30,
        "hours_practice": 15,
        "hours_self_study": 90,
        "room_equipment": "Phòng máy tính, máy chiếu",
        "subsequent_course": "Thực hành Bảo mật Hệ thống",
        "corequisite": "Thực hành An toàn thông tin",
        "summary": "Mô tả tóm tắt học phần An toàn thông tin.",
        "clo_plo_matrix": [
            {"clo": "CLO1", "plo": "PLO1", "level": "I"},
            {"clo": "CLO2", "plo": "PLO2", "level": "R"},
        ],
        "textbooks": ["Giáo trình An toàn thông tin cơ bản (Lab K6, 2026)."],
        "references": ["OWASP ASVS.", "NIST SP 800-162."],
        "compiled_by": "Giảng viên CNTT 01",
        "responsible_lecturer": "Giảng viên CNTT 01",
        "compiled_date": "2026-09-01",
        "approved_date": "2026-09-15",
        "approver_name": "Trưởng khoa CNTT",
    }

    try:
        with (
            patch("app.routers.syllabi.db", fake_db),
            patch("app.pep.db", fake_db),
            patch("app.routers.syllabi.decision_core.decide", side_effect=_fake_decide),
            patch("app.pep.decision_core.decide", side_effect=_fake_decide),
            patch("app.pep.decision_core.audit_logger.log"),
        ):
            put_resp = client.put("/api/syllabi/DC-CNTT-001", json=payload)
            assert put_resp.status_code == 200
            put_data = put_resp.json()
            for key, expected in payload.items():
                assert put_data[key] == expected

            get_resp = client.get("/api/syllabi/DC-CNTT-001")
            assert get_resp.status_code == 200
            get_data = get_resp.json()
            for key, expected in payload.items():
                assert get_data[key] == expected
    finally:
        app.dependency_overrides.clear()
