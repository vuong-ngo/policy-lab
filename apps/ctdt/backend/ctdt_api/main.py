"""Standalone CTDT (Syllabus Management) FastAPI backend.

Owns its own PostgreSQL syllabus database and delegates every authorization
decision to Policy Lab Decision API via POST /api/authorize (External PEP).
"""

from contextlib import asynccontextmanager
import json
import os
import time
from typing import Any, Dict, List, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Request, status
from fastapi.responses import JSONResponse

from ctdt_api import db
from ctdt_api.auth import AuthContext, get_current_user
from ctdt_api.authz_client import AuthzDecision, decision_client
from ctdt_api.models import SyllabusUpdateRequest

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


class ForbiddenDecisionError(Exception):
    def __init__(self, decision: AuthzDecision):
        self.decision = decision


@asynccontextmanager
async def lifespan(_app: FastAPI):
    db.wait_for_db(max_retries=15, delay_s=1.0)
    yield
    db.close_pool()


app = FastAPI(
    title="CTDT Syllabus Management Backend",
    description="Standalone CTDT application backend backed by its own PostgreSQL DB and Policy Lab Decision API (External PEP).",
    version="2.0.0",
    lifespan=lifespan,
)


@app.exception_handler(ForbiddenDecisionError)
async def forbidden_handler(_request: Request, exc: ForbiddenDecisionError):
    dec = exc.decision
    return JSONResponse(
        status_code=status.HTTP_403_FORBIDDEN,
        content={
            "decision": "deny",
            "reason": dec.reason,
            "detail": dec.reason,
            "engine": dec.engine,
            "latency_ms": dec.latency_ms,
            "end_to_end_ms": dec.end_to_end_ms,
        },
    )


def _lab_mode_enabled() -> bool:
    return os.getenv("LAB_MODE", "true").strip().lower() == "true"


def _resolve_engine_override(
    x_auth_engine: Optional[str] = Header(default=None, alias="X-Auth-Engine"),
) -> Optional[str]:
    if x_auth_engine and _lab_mode_enabled():
        chosen = x_auth_engine.strip().lower()
        if chosen not in ("opa", "cedar", "keycloak"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid X-Auth-Engine header. Expected opa, cedar, or keycloak.",
            )
        return chosen
    return None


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


def _enforce_access(
    user: AuthContext,
    action: str,
    syllabus_id: str,
    engine_override: Optional[str],
) -> AuthzDecision:
    if db.fetch_one("SELECT id FROM syllabus WHERE id = %s", (syllabus_id,)) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Syllabus {syllabus_id} does not exist.",
        )

    dec = decision_client.authorize(
        bearer_token=user.token,
        action=action,
        resource_type="syllabus",
        resource_id=syllabus_id,
        engine=engine_override,
    )
    if dec.decision != "allow":
        raise ForbiddenDecisionError(dec)
    return dec


@app.get("/health")
def health_check():
    db_ok = False
    try:
        row = db.fetch_one("SELECT 1 AS ok")
        db_ok = row is not None and row.get("ok") == 1
    except Exception:
        db_ok = False
    return {
        "status": "ok" if db_ok else "degraded",
        "service": "ctdt-backend",
        "db": db_ok,
        "lab_mode": _lab_mode_enabled(),
    }


@app.get("/api/me")
def get_me(user: AuthContext = Depends(get_current_user)):
    khoa_row = (
        db.fetch_one("SELECT ma, ten FROM khoa WHERE ma = %s", (user.khoa,))
        if user.khoa
        else None
    )
    primary_role = next(
        (role for role in ("giang_vien", "sinh_vien") if role in user.roles),
        user.roles[0] if user.roles else "unknown",
    )
    return {
        "username": user.subject,
        "ho_ten": user.full_name,
        "role": primary_role,
        "khoa": user.khoa,
        "khoa_ten": khoa_row["ten"] if khoa_row else None,
        "jwt_roles": user.roles,
        "lab_mode": _lab_mode_enabled(),
        "default_engine": decision_client.get_active_engine(),
        "available_engines": ["opa", "cedar", "keycloak"],
    }


@app.get("/api/lab/catalog")
def get_syllabus_catalog(user: AuthContext = Depends(get_current_user)):
    if not _lab_mode_enabled():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lab endpoints are disabled outside lab mode.",
        )
    syllabi = db.fetch_all("SELECT id, ten, khoa_ma AS khoa FROM syllabus ORDER BY id")
    return {"syllabi": syllabi}


@app.get("/api/syllabi")
def list_syllabi(
    user: AuthContext = Depends(get_current_user),
    engine_override: Optional[str] = Depends(_resolve_engine_override),
):
    rows = db.fetch_all(f"{SYLLABUS_SELECT} ORDER BY s.id")
    visible = []
    active_engine = engine_override or decision_client.get_active_engine()

    for row in rows:
        view_dec = decision_client.authorize(
            bearer_token=user.token,
            action="view",
            resource_type="syllabus",
            resource_id=row["id"],
            engine=engine_override,
            purpose="list_filter",
        )
        active_engine = view_dec.engine
        if view_dec.decision == "allow":
            edit_dec = decision_client.authorize(
                bearer_token=user.token,
                action="edit",
                resource_type="syllabus",
                resource_id=row["id"],
                engine=engine_override,
                purpose="list_filter",
            )
            visible.append(
                {
                    **_serialize_syllabus(row),
                    "can_edit": edit_dec.decision == "allow",
                }
            )

    return {"items": visible, "engine": active_engine}


@app.get("/api/syllabi/{syllabus_id}")
def get_syllabus(
    syllabus_id: str,
    user: AuthContext = Depends(get_current_user),
    engine_override: Optional[str] = Depends(_resolve_engine_override),
):
    req_start = time.perf_counter()
    dec = _enforce_access(user, "view", syllabus_id, engine_override)
    row = db.fetch_one(f"{SYLLABUS_SELECT} WHERE s.id = %s", (syllabus_id,))
    edit_dec = decision_client.authorize(
        bearer_token=user.token,
        action="edit",
        resource_type="syllabus",
        resource_id=syllabus_id,
        engine=engine_override,
        purpose="list_filter",
    )
    req_total_ms = round((time.perf_counter() - req_start) * 1000.0, 3)

    return {
        **_serialize_syllabus(row),
        "can_edit": edit_dec.decision == "allow",
        "authz": {
            "decision": dec.decision,
            "reason": dec.reason,
            "engine": dec.engine,
            "latency_ms": dec.latency_ms,
            "end_to_end_ms": dec.end_to_end_ms,
            "request_total_ms": req_total_ms,
        },
    }


@app.put("/api/syllabi/{syllabus_id}")
def update_syllabus(
    syllabus_id: str,
    body: SyllabusUpdateRequest,
    user: AuthContext = Depends(get_current_user),
    engine_override: Optional[str] = Depends(_resolve_engine_override),
):
    req_start = time.perf_counter()
    dec = _enforce_access(user, "edit", syllabus_id, engine_override)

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
    req_total_ms = round((time.perf_counter() - req_start) * 1000.0, 3)

    return {
        **_serialize_syllabus(row),
        "can_edit": True,
        "authz": {
            "decision": dec.decision,
            "reason": dec.reason,
            "engine": dec.engine,
            "latency_ms": dec.latency_ms,
            "end_to_end_ms": dec.end_to_end_ms,
            "request_total_ms": req_total_ms,
        },
    }
