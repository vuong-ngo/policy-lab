import html
import os
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, status
from fastapi.responses import HTMLResponse
from pydantic import BaseModel

from app import db
from app.auth import AuthContext, get_current_user
from app.decision_core import VALID_ENGINES
from app.models import EnrollmentUpdateRequest
from app.pep import get_active_engine, set_active_engine
from services.keycloak.sync_keycloak import sync_db_to_keycloak

router = APIRouter(prefix="/api/lab", tags=["Lab Tools"])
control_router = APIRouter(prefix="/lab", tags=["Lab Control"])


def _require_lab_mode():
    if os.getenv("LAB_MODE", "true").strip().lower() != "true":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lab endpoints bị tắt ngoài chế độ lab.",
        )


def _require_lab_admin(x_lab_admin_key: Optional[str] = Header(default=None, alias="X-Lab-Admin-Key")):
    _require_lab_mode()
    expected = os.getenv("LAB_ADMIN_KEY", "")
    if not x_lab_admin_key or x_lab_admin_key != expected:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Khóa quản trị lab (X-Lab-Admin-Key) không hợp lệ.",
        )


def _require_lecturer_or_admin(
    user: AuthContext = Depends(get_current_user),
    x_lab_admin_key: Optional[str] = Header(default=None, alias="X-Lab-Admin-Key"),
) -> AuthContext:
    _require_lab_mode()
    expected = os.getenv("LAB_ADMIN_KEY", "")
    if x_lab_admin_key and x_lab_admin_key == expected:
        return user
    if "giang_vien" in user.roles:
        return user
    row = db.fetch_one("SELECT role FROM app_user WHERE username = %s", (user.subject,))
    if row is not None and row.get("role") == "giang_vien":
        return user
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Chỉ giảng viên hoặc quản trị lab mới có quyền đổi engine mặc định.",
    )


@router.get("/engine")
def get_lab_engine(user: AuthContext = Depends(get_current_user)):
    _require_lab_mode()
    return {"engine": get_active_engine()}


class EngineSwitchRequest(BaseModel):
    engine: str


@router.post("/engine")
def set_lab_engine(
    body: EngineSwitchRequest,
    user: AuthContext = Depends(_require_lecturer_or_admin),
):
    _require_lab_mode()
    try:
        return {"engine": set_active_engine(body.engine)}
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))


@router.get("/catalog")
def get_resource_catalog(user: AuthContext = Depends(get_current_user)):
    """
    Trả danh sách mã & tên tài nguyên (không kèm dữ liệu người dùng khác)
    để FE có thể thử mở các tài nguyên ngoài quyền nhằm minh họa 403 + lý do NFR-04.
    """
    _require_lab_mode()
    syllabi = db.fetch_all("SELECT id, ten, khoa_ma AS khoa FROM syllabus ORDER BY id")
    courses = db.fetch_all("SELECT id, ten FROM course ORDER BY id")
    return {"syllabi": syllabi, "courses": courses}


@router.get("/enrollments")
def list_enrollments(
    user: AuthContext = Depends(get_current_user),
    _: None = Depends(_require_lab_admin),
):
    rows = db.fetch_all(
        """
        SELECT e.course_id, c.ten AS course_ten, e.username, u.ho_ten, e.status, e.updated_at
        FROM enrollment e
        JOIN course c ON c.id = e.course_id
        JOIN app_user u ON u.username = e.username
        ORDER BY e.course_id, e.username
        """
    )
    students = db.fetch_all(
        "SELECT username, ho_ten, khoa_ma AS khoa FROM app_user WHERE role = 'sinh_vien' ORDER BY username"
    )
    courses = db.fetch_all("SELECT id, ten FROM course ORDER BY id")
    return {
        "enrollments": [
            {**r, "updated_at": r["updated_at"].isoformat() if r["updated_at"] else None}
            for r in rows
        ],
        "students": students,
        "courses": courses,
    }


@router.post("/enrollments")
def upsert_enrollment(
    body: EnrollmentUpdateRequest,
    user: AuthContext = Depends(get_current_user),
    _: None = Depends(_require_lab_admin),
):
    if not db.fetch_one("SELECT id FROM course WHERE id = %s", (body.course_id,)):
        raise HTTPException(status_code=404, detail="Khóa học không tồn tại")
    if not db.fetch_one("SELECT username FROM app_user WHERE username = %s", (body.username,)):
        raise HTTPException(status_code=404, detail="Người dùng không tồn tại")

    db.execute(
        """
        INSERT INTO enrollment (course_id, username, status, updated_at)
        VALUES (%s, %s, %s, NOW())
        ON CONFLICT (course_id, username)
        DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()
        """,
        (body.course_id, body.username, body.status),
    )

    sync_result = None
    sync_warning = None
    try:
        sync_result = sync_db_to_keycloak()
    except Exception as e:
        sync_warning = str(e)

    return {
        "status": "updated",
        "course_id": body.course_id,
        "username": body.username,
        "enrollment_status": body.status,
        "keycloak_sync": sync_result,
        "keycloak_sync_warning": sync_warning,
    }


_LAB_CONTROL_HTML = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Policy Lab — Authorization Engine Control</title>
  <style>
    :root { --primary: #457A4C; --mid: #64B37C; --mint: #DCEFC4; --bg: #F5F7F5; --text: #1F2A22; --sub: #546357; --border: #D9E4DB; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: var(--bg); color: var(--text); }
    .wrap { max-width: 760px; margin: 40px auto; padding: 0 20px; }
    .card { background: #fff; border: 1px solid var(--border); border-radius: 14px; padding: 28px; box-shadow: 0 2px 10px rgba(0,0,0,0.04); margin-bottom: 20px; }
    h1 { margin: 0 0 6px; font-size: 22px; color: var(--primary); }
    p.sub { margin: 0 0 20px; color: var(--sub); font-size: 14px; line-height: 1.5; }
    .status { display: inline-flex; align-items: center; gap: 8px; padding: 6px 14px; border-radius: 999px; background: var(--mint); color: var(--primary); font-weight: 700; font-size: 13.5px; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; }
    button.eng { text-align: left; padding: 16px; border-radius: 10px; border: 2px solid var(--border); background: #fff; cursor: pointer; transition: all 0.15s ease; }
    button.eng:hover { border-color: var(--mid); }
    button.eng.active { border-color: var(--primary); background: #F1F8F2; }
    button.eng .name { font-size: 16px; font-weight: 700; color: var(--text); margin-bottom: 4px; }
    button.eng .desc { font-size: 12.5px; color: var(--sub); line-height: 1.4; }
    .msg { margin-top: 16px; font-size: 13.5px; min-height: 20px; color: var(--primary); font-weight: 600; }
    .msg.err { color: #C0392B; }
    .links { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; }
    a.link { display: block; text-decoration: none; padding: 12px 14px; border-radius: 8px; border: 1px solid var(--border); color: var(--primary); font-weight: 600; font-size: 13.5px; background: #FAFCFA; text-align: center; }
    a.link:hover { background: var(--mint); }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <h1>Policy Lab &mdash; Authorization Engine Control</h1>
      <p class="sub">
        Select the active Policy Decision Point (PDP) for the entire lab.
        Both <strong>CTDT</strong> and <strong>Moodle LMS</strong> remain independent applications and query Decision API using the engine selected here.
      </p>
      <div class="status">Active Engine: <span id="active-label">loading...</span></div>
      <div class="grid">
        <button class="eng" data-engine="opa" onclick="switchEngine('opa')">
          <div class="name">OPA (Rego)</div>
          <div class="desc">Declarative Rego v1 policy engine receiving dynamic facts from PostgreSQL.</div>
        </button>
        <button class="eng" data-engine="cedar" onclick="switchEngine('cedar')">
          <div class="name">Cedar (Rust HTTP)</div>
          <div class="desc">Schema-validated cedar-policy v4 microservice running on Rust/Axum.</div>
        </button>
        <button class="eng" data-engine="keycloak" onclick="switchEngine('keycloak')">
          <div class="name">Keycloak (UMA 2.0)</div>
          <div class="desc">Keycloak Authorization Services evaluating synced UMA permissions.</div>
        </button>
      </div>
      <div id="msg" class="msg"></div>
    </div>

    <div class="card">
      <h1 style="font-size:17px;margin-bottom:14px;">Lab Services</h1>
      <div class="links">
        <a class="link" href="http://localhost:__CTDT_PORT__" target="_blank" rel="noreferrer">CTDT Web (:__CTDT_PORT__)</a>
        <a class="link" href="http://localhost:__MOODLE_PORT__" target="_blank" rel="noreferrer">Moodle LMS (:__MOODLE_PORT__)</a>
        <a class="link" href="http://localhost:__GRAFANA_PORT__" target="_blank" rel="noreferrer">Grafana (:__GRAFANA_PORT__)</a>
        <a class="link" href="http://localhost:__KEYCLOAK_PORT__" target="_blank" rel="noreferrer">Keycloak (:__KEYCLOAK_PORT__)</a>
      </div>
    </div>
  </div>
  <script>
    function renderActive(eng) {
      document.getElementById('active-label').textContent = eng.toUpperCase();
      document.querySelectorAll('button.eng').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.engine === eng);
      });
    }
    async function loadStatus() {
      const resp = await fetch('/lab/status');
      const data = await resp.json();
      renderActive(data.engine);
    }
    async function switchEngine(next) {
      const msgEl = document.getElementById('msg');
      msgEl.className = 'msg';
      msgEl.textContent = 'Switching engine...';
      try {
        const resp = await fetch('/lab/engine', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ engine: next }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.detail || 'Failed to switch engine');
        renderActive(data.engine);
        msgEl.textContent = 'Switched active engine to ' + data.engine.toUpperCase() + ' (applies to CTDT and Moodle).';
      } catch (err) {
        msgEl.className = 'msg err';
        msgEl.textContent = err.message;
      }
    }
    loadStatus();
  </script>
</body>
</html>
"""


def _render_lab_control_html() -> str:
    ports = {
        "__CTDT_PORT__": html.escape(os.getenv("CTDT_PORT", "8082").strip() or "8082"),
        "__MOODLE_PORT__": html.escape(os.getenv("MOODLE_PORT", "8081").strip() or "8081"),
        "__GRAFANA_PORT__": html.escape(os.getenv("GRAFANA_PORT", "3000").strip() or "3000"),
        "__KEYCLOAK_PORT__": html.escape(os.getenv("KEYCLOAK_PORT", "8080").strip() or "8080"),
    }
    rendered = _LAB_CONTROL_HTML
    for token, value in ports.items():
        rendered = rendered.replace(token, value)
    return rendered


@control_router.get("", response_class=HTMLResponse)
def lab_control_page():
    _require_lab_mode()
    return HTMLResponse(content=_render_lab_control_html())


@control_router.get("/status")
def lab_control_status():
    _require_lab_mode()
    return {"engine": get_active_engine(), "engines": list(VALID_ENGINES)}


@control_router.post("/engine")
def lab_control_set_engine(
    body: EngineSwitchRequest,
    sec_fetch_site: Optional[str] = Header(default=None, alias="Sec-Fetch-Site"),
):
    _require_lab_mode()
    if sec_fetch_site and sec_fetch_site.strip().lower() == "cross-site":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cross-site requests to /lab/engine are not allowed.",
        )
    try:
        return {"engine": set_active_engine(body.engine)}
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
