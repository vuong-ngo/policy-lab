import json
import os
import time
from typing import Any, Dict, List, Optional

import httpx

from app import db


class _KeycloakAdminAuth(httpx.Auth):
    """Automatically obtains and refreshes Keycloak master admin tokens on 401."""

    def __init__(self, base_url: str, admin_user: str, admin_pass: str) -> None:
        self._base_url = base_url
        self._admin_user = admin_user
        self._admin_pass = admin_pass
        self._token: Optional[str] = None

    def _fetch_token(self) -> str:
        last_exc: Optional[Exception] = None
        for attempt in range(3):
            try:
                with httpx.Client(timeout=90.0) as token_client:
                    resp = token_client.post(
                        f"{self._base_url}/realms/master/protocol/openid-connect/token",
                        data={
                            "grant_type": "password",
                            "client_id": "admin-cli",
                            "username": self._admin_user,
                            "password": self._admin_pass,
                        },
                    )
                    resp.raise_for_status()
                    return resp.json()["access_token"]
            except (httpx.TimeoutException, httpx.ConnectError) as exc:
                last_exc = exc
                if attempt < 2:
                    time.sleep(5)
        assert last_exc is not None
        raise last_exc

    def auth_flow(self, request: httpx.Request):
        if not self._token:
            self._token = self._fetch_token()
        request.headers["Authorization"] = f"Bearer {self._token}"
        response = yield request
        if response.status_code == 401:
            self._token = self._fetch_token()
            request.headers["Authorization"] = f"Bearer {self._token}"
            yield request


def _get_admin_token(client: httpx.Client, base_url: str, admin_user: str, admin_pass: str) -> str:
    resp = client.post(
        f"{base_url}/realms/master/protocol/openid-connect/token",
        data={
            "grant_type": "password",
            "client_id": "admin-cli",
            "username": admin_user,
            "password": admin_pass,
        },
    )
    resp.raise_for_status()
    return resp.json()["access_token"]


def _get_client_uuid(client: httpx.Client, api_base: str, headers: Dict[str, str], client_id: str) -> str:
    resp = client.get(f"{api_base}/clients", headers=headers, params={"clientId": client_id})
    resp.raise_for_status()
    items = resp.json()
    if not items:
        raise RuntimeError(f"Không tìm thấy client '{client_id}' trong Keycloak.")
    return items[0]["id"]


def _ensure_group(client: httpx.Client, api_base: str, headers: Dict[str, str], group_name: str) -> str:
    resp = client.get(f"{api_base}/groups", headers=headers, params={"search": group_name})
    resp.raise_for_status()
    for g in resp.json():
        if g.get("name") == group_name:
            return g["id"]

    create_resp = client.post(f"{api_base}/groups", headers=headers, json={"name": group_name})
    create_resp.raise_for_status()
    resp2 = client.get(f"{api_base}/groups", headers=headers, params={"search": group_name})
    resp2.raise_for_status()
    for g in resp2.json():
        if g.get("name") == group_name:
            return g["id"]
    raise RuntimeError(f"Không thể tạo group {group_name}")


def _get_user_map(client: httpx.Client, api_base: str, headers: Dict[str, str]) -> Dict[str, str]:
    resp = client.get(f"{api_base}/users", headers=headers, params={"max": 200})
    resp.raise_for_status()
    return {u["username"]: u["id"] for u in resp.json()}


def _sync_user_policy(
    client: httpx.Client,
    authz_base: str,
    headers: Dict[str, str],
    policy_name: str,
    user_ids: List[str],
) -> str:
    resp = client.get(f"{authz_base}/policy/user", headers=headers, params={"name": policy_name})
    resp.raise_for_status()
    existing = [p for p in resp.json() if p.get("name") == policy_name]

    payload = {
        "name": policy_name,
        "type": "user",
        "logic": "POSITIVE",
        "decisionStrategy": "UNANIMOUS",
        "users": user_ids,
    }
    if existing:
        pid = existing[0]["id"]
        payload["id"] = pid
        upd = client.put(f"{authz_base}/policy/user/{pid}", headers=headers, json=payload)
        upd.raise_for_status()
        return pid

    cr = client.post(f"{authz_base}/policy/user", headers=headers, json=payload)
    cr.raise_for_status()
    return cr.json()["id"]


def _ensure_resource(
    client: httpx.Client,
    authz_base: str,
    headers: Dict[str, str],
    resource_name: str,
) -> str:
    scopes_payload = [{"name": "view"}, {"name": "edit"}]
    resp = client.get(f"{authz_base}/resource", headers=headers, params={"name": resource_name})
    resp.raise_for_status()
    for r in resp.json():
        if r.get("name") == resource_name:
            rid = r["_id"]
            existing_scopes = {s.get("name") for s in r.get("scopes", [])}
            if existing_scopes == {"view", "edit"}:
                return rid
            upd = client.put(
                f"{authz_base}/resource/{rid}",
                headers=headers,
                json={
                    "_id": rid,
                    "name": resource_name,
                    "displayName": resource_name,
                    "scopes": scopes_payload,
                },
            )
            upd.raise_for_status()
            return rid

    cr = client.post(
        f"{authz_base}/resource",
        headers=headers,
        json={
            "name": resource_name,
            "displayName": resource_name,
            "scopes": scopes_payload,
        },
    )
    cr.raise_for_status()
    return cr.json()["_id"]


def _delete_scope_permission_if_exists(
    client: httpx.Client, authz_base: str, headers: Dict[str, str], perm_name: str
) -> None:
    resp = client.get(f"{authz_base}/permission/scope", headers=headers, params={"name": perm_name})
    resp.raise_for_status()
    for p in resp.json():
        if p.get("name") == perm_name:
            del_resp = client.delete(f"{authz_base}/permission/scope/{p['id']}", headers=headers)
            del_resp.raise_for_status()


def _get_policy_id(
    client: httpx.Client, authz_base: str, headers: Dict[str, str], policy_type: str, policy_name: str
) -> Optional[str]:
    resp = client.get(f"{authz_base}/policy/{policy_type}", headers=headers, params={"name": policy_name})
    resp.raise_for_status()
    for p in resp.json():
        if p.get("name") == policy_name:
            return p["id"]
    return None


def _ensure_resource_permission(
    client: httpx.Client,
    authz_base: str,
    headers: Dict[str, str],
    perm_name: str,
    resource_id: str,
    policy_ids: List[str],
) -> None:
    resp = client.get(f"{authz_base}/permission/resource", headers=headers, params={"name": perm_name})
    resp.raise_for_status()
    existing = [p for p in resp.json() if p.get("name") == perm_name]
    payload = {
        "name": perm_name,
        "type": "resource",
        "logic": "POSITIVE",
        "decisionStrategy": "UNANIMOUS",
        "resources": [resource_id],
        "policies": policy_ids,
    }
    if existing:
        pid = existing[0]["id"]
        payload["id"] = pid
        upd = client.put(f"{authz_base}/permission/resource/{pid}", headers=headers, json=payload)
        upd.raise_for_status()
    else:
        cr = client.post(f"{authz_base}/permission/resource", headers=headers, json=payload)
        cr.raise_for_status()


def _ensure_scope_permission(
    client: httpx.Client,
    authz_base: str,
    headers: Dict[str, str],
    perm_name: str,
    resource_id: str,
    scope_names: List[str],
    policy_ids: List[str],
) -> None:
    scopes_resp = client.get(f"{authz_base}/scope", headers=headers)
    scopes_resp.raise_for_status()
    scope_map = {s["name"]: s["id"] for s in scopes_resp.json()}
    scope_ids = [scope_map[s] for s in scope_names if s in scope_map]

    resp = client.get(f"{authz_base}/permission/scope", headers=headers, params={"name": perm_name})
    resp.raise_for_status()
    existing = [p for p in resp.json() if p.get("name") == perm_name]

    payload = {
        "name": perm_name,
        "type": "scope",
        "logic": "POSITIVE",
        "decisionStrategy": "AFFIRMATIVE",
        "resources": [resource_id],
        "scopes": scope_ids,
        "policies": policy_ids,
    }
    if existing:
        pid = existing[0]["id"]
        payload["id"] = pid
        upd = client.put(f"{authz_base}/permission/scope/{pid}", headers=headers, json=payload)
        upd.raise_for_status()
    else:
        cr = client.post(f"{authz_base}/permission/scope", headers=headers, json=payload)
        cr.raise_for_status()


def sync_db_to_keycloak() -> Dict[str, Any]:
    """
    Đồng bộ dữ liệu từ PostgreSQL (users, groups, courses, instructors, active enrollments)
    sang Keycloak Authorization Services qua Admin REST API.
    """
    base_url = os.getenv("KEYCLOAK_INTERNAL_URL", "http://keycloak:8080").rstrip("/")
    realm = os.getenv("KEYCLOAK_REALM", "k6-lab")
    client_id = os.getenv("KEYCLOAK_CLIENT_ID", "k6-decision-api")
    admin_user = os.getenv("KEYCLOAK_ADMIN_USER") or os.getenv("KEYCLOAK_ADMIN_USERNAME") or "admin"
    admin_pass = os.getenv("KEYCLOAK_ADMIN_PASSWORD", "")

    users_db = db.fetch_all("SELECT username, khoa_ma FROM app_user ORDER BY username")
    syllabi_db = db.fetch_all("SELECT id, khoa_ma FROM syllabus ORDER BY id")
    courses_db = db.fetch_all("SELECT id FROM course ORDER BY id")
    instructors_db = db.fetch_all("SELECT course_id, username FROM course_instructor")
    enrollments_db = db.fetch_all(
        "SELECT course_id, username FROM enrollment WHERE status = 'active'"
    )

    auth = _KeycloakAdminAuth(base_url, admin_user, admin_pass)
    with httpx.Client(timeout=90.0, auth=auth) as client:
        headers: Dict[str, str] = {}
        api_base = f"{base_url}/admin/realms/{realm}"

        kc_client_uuid = _get_client_uuid(client, api_base, headers, client_id)
        authz_base = f"{api_base}/clients/{kc_client_uuid}/authz/resource-server"

        kc_users = _get_user_map(client, api_base, headers)

        # 1. Đồng bộ nhóm theo Khoa
        group_ids: Dict[str, str] = {}
        for u in users_db:
            gname = f"KHOA_{u['khoa_ma']}"
            if gname not in group_ids:
                group_ids[gname] = _ensure_group(client, api_base, headers, gname)

        # 2. Đảm bảo resource Đề cương dùng đúng 2 scope (view, edit) + permission gốc
        pol_gv_id = _get_policy_id(client, authz_base, headers, "role", "pol-giang-vien")
        for s in syllabi_db:
            dept_lower = s["khoa_ma"].lower()
            res_uuid = _ensure_resource(client, authz_base, headers, s["id"])
            for legacy_perm in (
                f"perm-dc-{dept_lower}-view",
                f"perm-dc-{dept_lower}-draft-gv",
                f"perm-dc-{dept_lower}-pending-tk",
                f"perm-dc-{dept_lower}-approved-tk",
            ):
                _delete_scope_permission_if_exists(client, authz_base, headers, legacy_perm)
            pol_dept_id = _get_policy_id(client, authz_base, headers, "group", f"pol-khoa-{dept_lower}")
            if pol_gv_id and pol_dept_id:
                _ensure_resource_permission(
                    client,
                    authz_base,
                    headers,
                    f"perm-dc-{dept_lower}",
                    res_uuid,
                    [pol_dept_id, pol_gv_id],
                )

        # 3. Đồng bộ từng khóa học (Resource + User Policies + Scope Permissions)
        synced_courses = []
        for c in courses_db:
            cid = c["id"]
            res_uuid = _ensure_resource(client, authz_base, headers, cid)
            suffix = cid.replace("LMS-", "").lower()

            inst_usernames = [r["username"] for r in instructors_db if r["course_id"] == cid]
            enr_usernames = [r["username"] for r in enrollments_db if r["course_id"] == cid]

            inst_kc_ids = [kc_users[u] for u in inst_usernames if u in kc_users]
            enr_kc_ids = [kc_users[u] for u in enr_usernames if u in kc_users]

            pol_gv_id = _sync_user_policy(
                client, authz_base, headers, f"pol-gv-{suffix}", inst_kc_ids
            )
            pol_sv_id = _sync_user_policy(
                client, authz_base, headers, f"pol-sv-{suffix}", enr_kc_ids
            )

            _ensure_scope_permission(
                client,
                authz_base,
                headers,
                f"perm-{suffix}-view",
                res_uuid,
                ["view"],
                [pol_sv_id, pol_gv_id],
            )
            _ensure_scope_permission(
                client,
                authz_base,
                headers,
                f"perm-{suffix}-edit",
                res_uuid,
                ["edit"],
                [pol_gv_id],
            )
            synced_courses.append(
                {
                    "course_id": cid,
                    "instructors": inst_usernames,
                    "active_enrolled": enr_usernames,
                }
            )

        return {
            "status": "ok",
            "realm": realm,
            "synced_courses": synced_courses,
        }


if __name__ == "__main__":
    db.wait_for_db()
    result = sync_db_to_keycloak()
    print(json.dumps(result, ensure_ascii=False, indent=2))
