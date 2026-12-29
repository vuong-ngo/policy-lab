import json
import time
from typing import Any, Dict, List

from fastapi import APIRouter, Depends

from app import db
from app.auth import AuthContext, get_current_user
from app.decision_core import decision_core
from app.models import SyllabusUpdateRequest
from app.pep import enforce_resource_access, log_allowed_request, resolve_engine

router = APIRouter(prefix="/api/syllabi", tags=["Syllabi"])

SYLLABUS_SELECT = """
SELECT
    s.id,
    s.khoa_ma AS khoa,
    k.ten AS khoa_ten,
    s.ten,
    s.noi_dung,
    s.credits,
    s.semester,
    s.course_code,
    s.english_name,
    s.knowledge_block,
    s.course_type,
    s.degree_level,
    s.major,
    s.hours_theory,
    s.hours_practice,
    s.hours_self_study,
    s.room_equipment,
    s.prerequisite,
    s.subsequent_course,
    s.corequisite,
    s.summary,
    s.objectives,
    s.clos,
    s.clo_plo_matrix,
    s.textbooks,
    s.references_list AS references,
    s.weekly_plan,
    s.assessments,
    s.compiled_by,
    s.responsible_lecturer,
    s.compiled_date,
    s.approved_date,
    s.approver_name,
    s.updated_by,
    s.updated_at
FROM syllabus s
JOIN khoa k ON k.ma = s.khoa_ma
"""

SCALAR_UPDATE_FIELDS = (
    "ten",
    "noi_dung",
    "credits",
    "semester",
    "course_code",
    "english_name",
    "knowledge_block",
    "course_type",
    "degree_level",
    "major",
    "hours_theory",
    "hours_practice",
    "hours_self_study",
    "room_equipment",
    "prerequisite",
    "subsequent_course",
    "corequisite",
    "summary",
    "objectives",
    "compiled_by",
    "responsible_lecturer",
    "compiled_date",
    "approved_date",
    "approver_name",
)
JSONB_MODEL_FIELDS = (
    ("clos", "clos"),
    ("clo_plo_matrix", "clo_plo_matrix"),
    ("weekly_plan", "weekly_plan"),
    ("assessments", "assessments"),
)
JSONB_STR_LIST_FIELDS = (("textbooks", "textbooks"), ("references", "references_list"))


def _normalize_json_list(value: Any) -> List[Any]:
    if value is None:
        return []
    if isinstance(value, str):
        return json.loads(value)
    return list(value)


def _serialize_syllabus(row: Dict[str, Any]) -> Dict[str, Any]:
    updated_at = row.get("updated_at")
    return {
        **row,
        "clos": _normalize_json_list(row.get("clos")),
        "clo_plo_matrix": _normalize_json_list(row.get("clo_plo_matrix")),
        "textbooks": _normalize_json_list(row.get("textbooks")),
        "references": _normalize_json_list(row.get("references")),
        "weekly_plan": _normalize_json_list(row.get("weekly_plan")),
        "assessments": _normalize_json_list(row.get("assessments")),
        "updated_at": updated_at.isoformat() if hasattr(updated_at, "isoformat") else updated_at,
    }


@router.get("")
def list_syllabi(
    user: AuthContext = Depends(get_current_user),
    engine: str = Depends(resolve_engine),
):
    rows = db.fetch_all(f"{SYLLABUS_SELECT} ORDER BY s.id")

    visible = []
    for row in rows:
        res = decision_core.decide(
            subject=user.subject,
            action="view",
            resource_type="syllabus",
            resource_id=row["id"],
            engine=engine,
            bearer_token=user.token,
            source="app",
            purpose="list_filter",
        )
        if res["decision"] == "allow":
            edit_res = decision_core.decide(
                subject=user.subject,
                action="edit",
                resource_type="syllabus",
                resource_id=row["id"],
                engine=engine,
                bearer_token=user.token,
                source="app",
                purpose="list_filter",
            )
            visible.append(
                {
                    **_serialize_syllabus(row),
                    "can_edit": edit_res["decision"] == "allow",
                }
            )

    return {"items": visible, "engine": engine}


@router.get("/{syllabus_id}")
def get_syllabus(
    syllabus_id: str,
    user: AuthContext = Depends(get_current_user),
    engine: str = Depends(resolve_engine),
):
    req_start = time.perf_counter()
    dec = enforce_resource_access(
        user=user,
        action="view",
        resource_type="syllabus",
        resource_id=syllabus_id,
        engine=engine,
        req_start=req_start,
    )

    row = db.fetch_one(f"{SYLLABUS_SELECT} WHERE s.id = %s", (syllabus_id,))
    edit_res = decision_core.decide(
        subject=user.subject,
        action="edit",
        resource_type="syllabus",
        resource_id=syllabus_id,
        engine=engine,
        bearer_token=user.token,
        source="app",
        purpose="list_filter",
    )
    req_total_ms = log_allowed_request(user, "view", "syllabus", syllabus_id, dec, req_start)

    return {
        **_serialize_syllabus(row),
        "can_edit": edit_res["decision"] == "allow",
        "authz": {
            "decision": dec["decision"],
            "reason": dec["reason"],
            "engine": dec["engine"],
            "latency_ms": dec["latency_ms"],
            "end_to_end_ms": dec["end_to_end_ms"],
            "request_total_ms": req_total_ms,
        },
    }


@router.put("/{syllabus_id}")
def update_syllabus(
    syllabus_id: str,
    body: SyllabusUpdateRequest,
    user: AuthContext = Depends(get_current_user),
    engine: str = Depends(resolve_engine),
):
    req_start = time.perf_counter()
    dec = enforce_resource_access(
        user=user,
        action="edit",
        resource_type="syllabus",
        resource_id=syllabus_id,
        engine=engine,
        req_start=req_start,
    )

    set_clauses: List[str] = []
    params: List[Any] = []

    for field in SCALAR_UPDATE_FIELDS:
        value = getattr(body, field)
        if value is not None:
            set_clauses.append(f"{field} = %s")
            params.append(value)

    for field, col in JSONB_MODEL_FIELDS:
        value = getattr(body, field)
        if value is not None:
            set_clauses.append(f"{col} = %s::jsonb")
            params.append(json.dumps([item.model_dump() for item in value], ensure_ascii=False))

    for field, col in JSONB_STR_LIST_FIELDS:
        value = getattr(body, field)
        if value is not None:
            cleaned = [s.strip() for s in value if str(s).strip()]
            set_clauses.append(f"{col} = %s::jsonb")
            params.append(json.dumps(cleaned, ensure_ascii=False))

    set_clauses.append("updated_by = %s")
    params.append(user.subject)
    set_clauses.append("updated_at = NOW()")
    params.append(syllabus_id)

    db.execute(
        f"UPDATE syllabus SET {', '.join(set_clauses)} WHERE id = %s",
        tuple(params),
    )

    row = db.fetch_one(f"{SYLLABUS_SELECT} WHERE s.id = %s", (syllabus_id,))
    req_total_ms = log_allowed_request(user, "edit", "syllabus", syllabus_id, dec, req_start)

    return {
        **_serialize_syllabus(row),
        "can_edit": True,
        "authz": {
            "decision": dec["decision"],
            "reason": dec["reason"],
            "engine": dec["engine"],
            "latency_ms": dec["latency_ms"],
            "end_to_end_ms": dec["end_to_end_ms"],
            "request_total_ms": req_total_ms,
        },
    }
