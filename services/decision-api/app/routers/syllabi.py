import json
import time
from typing import Any, Dict, List

from fastapi import APIRouter, Depends

from app import db
from app.auth import AuthContext, get_current_user
from app.decision_core import decision_core
from app.models import SyllabusRejectRequest, SyllabusReviseRequest, SyllabusUpdateRequest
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
    s.prerequisite,
    s.objectives,
    s.clos,
    s.weekly_plan,
    s.assessments,
    s.status,
    s.version,
    s.submitted_by,
    s.submitted_at,
    s.approved_by,
    s.approved_at,
    s.rejected_by,
    s.rejected_at,
    s.reject_reason,
    s.revision_doc_no,
    s.revision_reason,
    s.revision_semester,
    s.updated_by,
    s.updated_at
FROM syllabus s
JOIN khoa k ON k.ma = s.khoa_ma
"""

SCALAR_UPDATE_FIELDS = ("ten", "noi_dung", "credits", "semester", "prerequisite", "objectives")
JSONB_UPDATE_FIELDS = ("clos", "weekly_plan", "assessments")
DATETIME_FIELDS = ("submitted_at", "approved_at", "rejected_at", "updated_at")


def _normalize_json_list(value: Any) -> List[Any]:
    if value is None:
        return []
    if isinstance(value, str):
        return json.loads(value)
    return list(value)


def _serialize_syllabus(row: Dict[str, Any]) -> Dict[str, Any]:
    out = {
        **row,
        "status": row.get("status", "draft"),
        "version": row.get("version", 1),
        "clos": _normalize_json_list(row.get("clos")),
        "weekly_plan": _normalize_json_list(row.get("weekly_plan")),
        "assessments": _normalize_json_list(row.get("assessments")),
    }
    for dt_field in DATETIME_FIELDS:
        val = out.get(dt_field)
        if hasattr(val, "isoformat"):
            out[dt_field] = val.isoformat()
    return out


def _evaluate_permissions(user: AuthContext, syllabus_id: str, engine: str) -> Dict[str, bool]:
    perms: Dict[str, bool] = {}
    for flag, action in (
        ("can_edit", "edit"),
        ("can_submit", "submit"),
        ("can_approve", "approve"),
        ("can_revise", "revise"),
    ):
        res = decision_core.decide(
            subject=user.subject,
            action=action,
            resource_type="syllabus",
            resource_id=syllabus_id,
            engine=engine,
            bearer_token=user.token,
            source="app",
            purpose="list_filter",
        )
        perms[flag] = res["decision"] == "allow"
    return perms


def _authz_block(dec: Dict[str, Any], req_total_ms: float) -> Dict[str, Any]:
    return {
        "decision": dec["decision"],
        "reason": dec["reason"],
        "engine": dec["engine"],
        "latency_ms": dec["latency_ms"],
        "end_to_end_ms": dec["end_to_end_ms"],
        "request_total_ms": req_total_ms,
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
            perms = _evaluate_permissions(user, row["id"], engine)
            visible.append({**_serialize_syllabus(row), **perms})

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
    perms = _evaluate_permissions(user, syllabus_id, engine)
    req_total_ms = log_allowed_request(user, "view", "syllabus", syllabus_id, dec, req_start)

    return {
        **_serialize_syllabus(row),
        **perms,
        "authz": _authz_block(dec, req_total_ms),
    }


@router.get("/{syllabus_id}/versions")
def list_syllabus_versions(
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

    rows = db.fetch_all(
        """
        SELECT id, syllabus_id, version, snapshot_json,
               revision_doc_no, revision_reason, revision_semester,
               revised_by, revised_at
        FROM syllabus_version
        WHERE syllabus_id = %s
        ORDER BY version DESC, id DESC
        """,
        (syllabus_id,),
    )
    items = []
    for r in rows:
        snap = r.get("snapshot_json")
        if isinstance(snap, str):
            snap = json.loads(snap)
        revised_at = r.get("revised_at")
        items.append(
            {
                **r,
                "snapshot_json": snap,
                "revised_at": revised_at.isoformat() if hasattr(revised_at, "isoformat") else revised_at,
            }
        )
    req_total_ms = log_allowed_request(user, "view", "syllabus", syllabus_id, dec, req_start)

    return {
        "syllabus_id": syllabus_id,
        "items": items,
        "authz": _authz_block(dec, req_total_ms),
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

    for field in JSONB_UPDATE_FIELDS:
        value = getattr(body, field)
        if value is not None:
            set_clauses.append(f"{field} = %s::jsonb")
            params.append(json.dumps([item.model_dump() for item in value], ensure_ascii=False))

    set_clauses.append("updated_by = %s")
    params.append(user.subject)
    set_clauses.append("updated_at = NOW()")
    params.append(syllabus_id)

    db.execute(
        f"UPDATE syllabus SET {', '.join(set_clauses)} WHERE id = %s",
        tuple(params),
    )

    row = db.fetch_one(f"{SYLLABUS_SELECT} WHERE s.id = %s", (syllabus_id,))
    perms = _evaluate_permissions(user, syllabus_id, engine)
    req_total_ms = log_allowed_request(user, "edit", "syllabus", syllabus_id, dec, req_start)

    return {
        **_serialize_syllabus(row),
        **perms,
        "authz": _authz_block(dec, req_total_ms),
    }


@router.post("/{syllabus_id}/submit")
def submit_syllabus(
    syllabus_id: str,
    user: AuthContext = Depends(get_current_user),
    engine: str = Depends(resolve_engine),
):
    req_start = time.perf_counter()
    dec = enforce_resource_access(
        user=user,
        action="submit",
        resource_type="syllabus",
        resource_id=syllabus_id,
        engine=engine,
        req_start=req_start,
    )

    db.execute(
        """
        UPDATE syllabus
        SET status = 'pending',
            submitted_by = %s,
            submitted_at = NOW(),
            updated_by = %s,
            updated_at = NOW()
        WHERE id = %s
        """,
        (user.subject, user.subject, syllabus_id),
    )

    row = db.fetch_one(f"{SYLLABUS_SELECT} WHERE s.id = %s", (syllabus_id,))
    perms = _evaluate_permissions(user, syllabus_id, engine)
    req_total_ms = log_allowed_request(user, "submit", "syllabus", syllabus_id, dec, req_start)

    return {
        **_serialize_syllabus(row),
        **perms,
        "authz": _authz_block(dec, req_total_ms),
    }


@router.post("/{syllabus_id}/approve")
def approve_syllabus(
    syllabus_id: str,
    user: AuthContext = Depends(get_current_user),
    engine: str = Depends(resolve_engine),
):
    req_start = time.perf_counter()
    dec = enforce_resource_access(
        user=user,
        action="approve",
        resource_type="syllabus",
        resource_id=syllabus_id,
        engine=engine,
        req_start=req_start,
    )

    db.execute(
        """
        UPDATE syllabus
        SET status = 'approved',
            approved_by = %s,
            approved_at = NOW(),
            reject_reason = '',
            updated_by = %s,
            updated_at = NOW()
        WHERE id = %s
        """,
        (user.subject, user.subject, syllabus_id),
    )

    row = db.fetch_one(f"{SYLLABUS_SELECT} WHERE s.id = %s", (syllabus_id,))
    perms = _evaluate_permissions(user, syllabus_id, engine)
    req_total_ms = log_allowed_request(user, "approve", "syllabus", syllabus_id, dec, req_start)

    return {
        **_serialize_syllabus(row),
        **perms,
        "authz": _authz_block(dec, req_total_ms),
    }


@router.post("/{syllabus_id}/reject")
def reject_syllabus(
    syllabus_id: str,
    body: SyllabusRejectRequest,
    user: AuthContext = Depends(get_current_user),
    engine: str = Depends(resolve_engine),
):
    req_start = time.perf_counter()
    dec = enforce_resource_access(
        user=user,
        action="reject",
        resource_type="syllabus",
        resource_id=syllabus_id,
        engine=engine,
        req_start=req_start,
    )

    db.execute(
        """
        UPDATE syllabus
        SET status = 'draft',
            rejected_by = %s,
            rejected_at = NOW(),
            reject_reason = %s,
            updated_by = %s,
            updated_at = NOW()
        WHERE id = %s
        """,
        (user.subject, body.reason, user.subject, syllabus_id),
    )

    row = db.fetch_one(f"{SYLLABUS_SELECT} WHERE s.id = %s", (syllabus_id,))
    perms = _evaluate_permissions(user, syllabus_id, engine)
    req_total_ms = log_allowed_request(user, "reject", "syllabus", syllabus_id, dec, req_start)

    return {
        **_serialize_syllabus(row),
        **perms,
        "authz": _authz_block(dec, req_total_ms),
    }


@router.post("/{syllabus_id}/revise")
def revise_syllabus(
    syllabus_id: str,
    body: SyllabusReviseRequest,
    user: AuthContext = Depends(get_current_user),
    engine: str = Depends(resolve_engine),
):
    req_start = time.perf_counter()
    dec = enforce_resource_access(
        user=user,
        action="revise",
        resource_type="syllabus",
        resource_id=syllabus_id,
        engine=engine,
        req_start=req_start,
    )

    current_row = db.fetch_one(f"{SYLLABUS_SELECT} WHERE s.id = %s", (syllabus_id,))
    snapshot = _serialize_syllabus(current_row)

    db.execute(
        """
        INSERT INTO syllabus_version (
            syllabus_id, version, snapshot_json,
            revision_doc_no, revision_reason, revision_semester, revised_by
        ) VALUES (%s, %s, %s::jsonb, %s, %s, %s, %s)
        """,
        (
            syllabus_id,
            snapshot["version"],
            json.dumps(snapshot, ensure_ascii=False),
            body.doc_no,
            body.reason,
            body.semester,
            user.subject,
        ),
    )

    db.execute(
        """
        UPDATE syllabus
        SET status = 'draft',
            version = version + 1,
            revision_doc_no = %s,
            revision_reason = %s,
            revision_semester = %s,
            semester = %s,
            updated_by = %s,
            updated_at = NOW()
        WHERE id = %s
        """,
        (body.doc_no, body.reason, body.semester, body.semester, user.subject, syllabus_id),
    )

    row = db.fetch_one(f"{SYLLABUS_SELECT} WHERE s.id = %s", (syllabus_id,))
    perms = _evaluate_permissions(user, syllabus_id, engine)
    req_total_ms = log_allowed_request(user, "revise", "syllabus", syllabus_id, dec, req_start)

    return {
        **_serialize_syllabus(row),
        **perms,
        "authz": _authz_block(dec, req_total_ms),
    }
