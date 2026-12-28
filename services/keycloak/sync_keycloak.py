import json
import os
from typing import Any, Dict, List

import httpx

from app import db

SYLLABUS_WORKFLOW_SCOPES = [
    "view",
    "edit:draft",
    "edit:pending",
    "edit:approved",
    "submit:draft",
    "submit:pending",
    "submit:approved",
    "approve:draft",
    "approve:pending",
    "approve:approved",
    "reject:draft",
    "reject:pending",
    "reject:approved",
    "revise:draft",
    "revise:pending",
    "revise:approved",
]

COURSE_SCOPES = ["view", "edit"]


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
        raise RuntimeError(f"Client '{client_id}' not found in Keycloak.")
    return items[0]["id"]


def _ensure_realm_role(
    client: httpx.Client, api_base: str, headers: Dict[str, str], role_name: str
) -> Dict[str, Any]:
    resp = client.get(f"{api_base}/roles/{role_name}", headers=headers)
    if resp.status_code == 404:
        cr = client.post(f"{api_base}/roles", headers=headers, json={"name": role_name})
        cr.raise_for_status()
        resp = client.get(f"{api_base}/roles/{role_name}", headers=headers)
    resp.raise_for_status()
    return resp.json()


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
    raise RuntimeError(f"Unable to create group {group_name}")


def _get_user_map(client: httpx.Client, api_base: str, headers: Dict[str, str]) -> Dict[str, str]:
    resp = client.get(f"{api_base}/users", headers=headers, params={"max": 200})
    resp.raise_for_status()
    return {u["username"]: u["id"] for u in resp.json()}


def _ensure_user(
    client: httpx.Client,
    api_base: str,
    headers: Dict[str, str],
    username: str,
    khoa_ma: str,
    role_obj: Dict[str, Any],
    group_id: str,
    demo_password: str,
    kc_users: Dict[str, str],
) -> str:
    user_id = kc_users.get(username)
    if not user_id:
        payload = {
            "username": username,
            "enabled": True,
            "firstName": username,
            "lastName": "Lab",
            "email": f"{username}@lab.invalid",
            "emailVerified": True,
            "attributes": {"khoa": [khoa_ma]},
        }
        cr = client.post(f"{api_base}/users", headers=headers, json=payload)
        cr.raise_for_status()
        refreshed = _get_user_map(client, api_base, headers)
        user_id = refreshed[username]
        kc_users[username] = user_id

        if demo_password:
            pwd_resp = client.put(
                f"{api_base}/users/{user_id}/reset-password",
                headers=headers,
                json={"type": "password", "value": demo_password, "temporary": False},
            )
            pwd_resp.raise_for_status()

    role_resp = client.post(
        f"{api_base}/users/{user_id}/role-mappings/realm",
        headers=headers,
        json=[{"id": role_obj["id"], "name": role_obj["name"]}],
    )
    role_resp.raise_for_status()

    grp_resp = client.put(f"{api_base}/users/{user_id}/groups/{group_id}", headers=headers)
    grp_resp.raise_for_status()
    return user_id


def _ensure_scopes(
    client: httpx.Client, authz_base: str, headers: Dict[str, str], scope_names: List[str]
) -> Dict[str, str]:
    resp = client.get(f"{authz_base}/scope", headers=headers)
    resp.raise_for_status()
    scope_map = {s["name"]: s["id"] for s in resp.json()}
    for name in scope_names:
        if name not in scope_map:
            cr = client.post(f"{authz_base}/scope", headers=headers, json={"name": name})
            cr.raise_for_status()
            scope_map[name] = cr.json()["id"]
    return scope_map


def _ensure_role_policy(
    client: httpx.Client,
    authz_base: str,
    headers: Dict[str, str],
    policy_name: str,
    role_id: str,
) -> str:
    resp = client.get(f"{authz_base}/policy/role", headers=headers, params={"name": policy_name})
    resp.raise_for_status()
    existing = [p for p in resp.json() if p.get("name") == policy_name]
    payload = {
        "name": policy_name,
        "type": "role",
        "logic": "POSITIVE",
        "decisionStrategy": "UNANIMOUS",
        "roles": [{"id": role_id, "required": False}],
    }
    if existing:
        pid = existing[0]["id"]
        payload["id"] = pid
        upd = client.put(f"{authz_base}/policy/role/{pid}", headers=headers, json=payload)
        upd.raise_for_status()
        return pid
    cr = client.post(f"{authz_base}/policy/role", headers=headers, json=payload)
    cr.raise_for_status()
    return cr.json()["id"]


def _ensure_group_policy(
    client: httpx.Client,
    authz_base: str,
    headers: Dict[str, str],
    policy_name: str,
    group_id: str,
) -> str:
    resp = client.get(f"{authz_base}/policy/group", headers=headers, params={"name": policy_name})
    resp.raise_for_status()
    existing = [p for p in resp.json() if p.get("name") == policy_name]
    payload = {
        "name": policy_name,
        "type": "group",
        "logic": "POSITIVE",
        "decisionStrategy": "UNANIMOUS",
        "groups": [{"id": group_id, "extendChildren": False}],
    }
    if existing:
        pid = existing[0]["id"]
        payload["id"] = pid
        upd = client.put(f"{authz_base}/policy/group/{pid}", headers=headers, json=payload)
        upd.raise_for_status()
        return pid
    cr = client.post(f"{authz_base}/policy/group", headers=headers, json=payload)
    cr.raise_for_status()
    return cr.json()["id"]


def _ensure_aggregate_policy(
    client: httpx.Client,
    authz_base: str,
    headers: Dict[str, str],
    policy_name: str,
    policy_ids: List[str],
    decision_strategy: str = "AFFIRMATIVE",
) -> str:
    resp = client.get(
        f"{authz_base}/policy/aggregate", headers=headers, params={"name": policy_name}
    )
    resp.raise_for_status()
    existing = [p for p in resp.json() if p.get("name") == policy_name]
    payload = {
        "name": policy_name,
        "type": "aggregate",
        "logic": "POSITIVE",
        "decisionStrategy": decision_strategy,
        "policies": policy_ids,
    }
    if existing:
        pid = existing[0]["id"]
        payload["id"] = pid
        upd = client.put(f"{authz_base}/policy/aggregate/{pid}", headers=headers, json=payload)
        upd.raise_for_status()
        return pid
    cr = client.post(f"{authz_base}/policy/aggregate", headers=headers, json=payload)
    cr.raise_for_status()
    return cr.json()["id"]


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
    scope_names: List[str],
) -> str:
    scopes_payload = [{"name": s} for s in scope_names]
    resp = client.get(f"{authz_base}/resource", headers=headers, params={"name": resource_name})
    resp.raise_for_status()
    for r in resp.json():
        if r.get("name") == resource_name:
            rid = r["_id"]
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


def _delete_resource_permission_if_exists(
    client: httpx.Client, authz_base: str, headers: Dict[str, str], perm_name: str
) -> None:
    resp = client.get(
        f"{authz_base}/permission/resource", headers=headers, params={"name": perm_name}
    )
    resp.raise_for_status()
    for p in resp.json():
        if p.get("name") == perm_name:
            del_resp = client.delete(
                f"{authz_base}/permission/resource/{p['id']}", headers=headers
            )
            del_resp.raise_for_status()


def _ensure_scope_permission(
    client: httpx.Client,
    authz_base: str,
    headers: Dict[str, str],
    perm_name: str,
    resource_id: str,
    scope_names: List[str],
    policy_ids: List[str],
    scope_map: Dict[str, str],
    decision_strategy: str = "AFFIRMATIVE",
) -> None:
    scope_ids = [scope_map[s] for s in scope_names if s in scope_map]

    resp = client.get(f"{authz_base}/permission/scope", headers=headers, params={"name": perm_name})
    resp.raise_for_status()
    existing = [p for p in resp.json() if p.get("name") == perm_name]

    payload = {
        "name": perm_name,
        "type": "scope",
        "logic": "POSITIVE",
        "decisionStrategy": decision_strategy,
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
    Synchronize PostgreSQL data (roles, users, groups, syllabi workflow permissions,
    courses, instructors, active enrollments) to Keycloak via Admin REST API.
    """
    base_url = os.getenv("KEYCLOAK_INTERNAL_URL", "http://keycloak:8080").rstrip("/")
    realm = os.getenv("KEYCLOAK_REALM", "k6-lab")
    client_id = os.getenv("KEYCLOAK_CLIENT_ID", "k6-decision-api")
    admin_user = os.getenv("KEYCLOAK_ADMIN_USER") or os.getenv("KEYCLOAK_ADMIN_USERNAME") or "admin"
    admin_pass = os.getenv("KEYCLOAK_ADMIN_PASSWORD", "")
    demo_password = os.getenv("LAB_DEMO_PASSWORD", "")

    users_db = db.fetch_all("SELECT username, role, khoa_ma FROM app_user ORDER BY username")
    syllabi_db = db.fetch_all("SELECT id, khoa_ma FROM syllabus ORDER BY id")
    courses_db = db.fetch_all("SELECT id FROM course ORDER BY id")
    instructors_db = db.fetch_all("SELECT course_id, username FROM course_instructor")
    enrollments_db = db.fetch_all(
        "SELECT course_id, username FROM enrollment WHERE status = 'active'"
    )

    with httpx.Client(timeout=15.0) as client:
        admin_token = _get_admin_token(client, base_url, admin_user, admin_pass)
        headers = {"Authorization": f"Bearer {admin_token}"}
        api_base = f"{base_url}/admin/realms/{realm}"

        kc_client_uuid = _get_client_uuid(client, api_base, headers, client_id)
        authz_base = f"{api_base}/clients/{kc_client_uuid}/authz/resource-server"

        # 1. Ensure realm roles and department groups
        role_objs = {
            rname: _ensure_realm_role(client, api_base, headers, rname)
            for rname in ("giang_vien", "sinh_vien", "truong_khoa")
        }

        group_ids: Dict[str, str] = {}
        for u in users_db:
            gname = f"KHOA_{u['khoa_ma']}"
            if gname not in group_ids:
                group_ids[gname] = _ensure_group(client, api_base, headers, gname)

        # 2. Ensure all DB users exist in Keycloak with role and primary department group
        kc_users = _get_user_map(client, api_base, headers)
        for u in users_db:
            _ensure_user(
                client=client,
                api_base=api_base,
                headers=headers,
                username=u["username"],
                khoa_ma=u["khoa_ma"],
                role_obj=role_objs[u["role"]],
                group_id=group_ids[f"KHOA_{u['khoa_ma']}"],
                demo_password=demo_password,
                kc_users=kc_users,
            )

        # 3. Ensure all UMA scopes and shared role/group/aggregate policies
        scope_map = _ensure_scopes(
            client, authz_base, headers, sorted(set(SYLLABUS_WORKFLOW_SCOPES + COURSE_SCOPES))
        )
        pol_gv_id = _ensure_role_policy(
            client, authz_base, headers, "pol-giang-vien", role_objs["giang_vien"]["id"]
        )
        pol_tk_id = _ensure_role_policy(
            client, authz_base, headers, "pol-truong-khoa", role_objs["truong_khoa"]["id"]
        )
        pol_gv_or_tk_id = _ensure_aggregate_policy(
            client, authz_base, headers, "pol-gv-or-tk", [pol_gv_id, pol_tk_id], "AFFIRMATIVE"
        )
        dept_policy_ids: Dict[str, str] = {}
        for gname, gid in group_ids.items():
            dept_lower = gname.removeprefix("KHOA_").lower()
            dept_policy_ids[dept_lower] = _ensure_group_policy(
                client, authz_base, headers, f"pol-khoa-{dept_lower}", gid
            )

        # 4. Synchronize syllabus resources and state-scoped workflow permissions
        synced_syllabi = []
        for s in syllabi_db:
            sid = s["id"]
            dept_lower = s["khoa_ma"].lower()
            res_uuid = _ensure_resource(client, authz_base, headers, sid, SYLLABUS_WORKFLOW_SCOPES)
            _delete_resource_permission_if_exists(
                client, authz_base, headers, f"perm-dc-{dept_lower}"
            )
            pol_dept_id = dept_policy_ids[dept_lower]

            _ensure_scope_permission(
                client, authz_base, headers, f"perm-dc-{dept_lower}-view",
                res_uuid, ["view"], [pol_dept_id, pol_gv_or_tk_id], scope_map, "UNANIMOUS",
            )
            _ensure_scope_permission(
                client, authz_base, headers, f"perm-dc-{dept_lower}-draft-gv",
                res_uuid, ["edit:draft", "submit:draft"], [pol_dept_id, pol_gv_id], scope_map, "UNANIMOUS",
            )
            _ensure_scope_permission(
                client, authz_base, headers, f"perm-dc-{dept_lower}-pending-tk",
                res_uuid, ["approve:pending", "reject:pending"], [pol_dept_id, pol_tk_id], scope_map, "UNANIMOUS",
            )
            _ensure_scope_permission(
                client, authz_base, headers, f"perm-dc-{dept_lower}-approved-tk",
                res_uuid, ["revise:approved"], [pol_dept_id, pol_tk_id], scope_map, "UNANIMOUS",
            )
            synced_syllabi.append({"syllabus_id": sid, "khoa": s["khoa_ma"]})

        # 5. Synchronize course resources, user policies and scope permissions
        synced_courses = []
        for c in courses_db:
            cid = c["id"]
            res_uuid = _ensure_resource(client, authz_base, headers, cid, COURSE_SCOPES)
            suffix = cid.replace("LMS-", "").lower()

            inst_usernames = [r["username"] for r in instructors_db if r["course_id"] == cid]
            enr_usernames = [r["username"] for r in enrollments_db if r["course_id"] == cid]

            inst_kc_ids = [kc_users[u] for u in inst_usernames if u in kc_users]
            enr_kc_ids = [kc_users[u] for u in enr_usernames if u in kc_users]

            pol_course_gv_id = _sync_user_policy(
                client, authz_base, headers, f"pol-gv-{suffix}", inst_kc_ids
            )
            pol_course_sv_id = _sync_user_policy(
                client, authz_base, headers, f"pol-sv-{suffix}", enr_kc_ids
            )

            _ensure_scope_permission(
                client, authz_base, headers, f"perm-{suffix}-view",
                res_uuid, ["view"], [pol_course_sv_id, pol_course_gv_id], scope_map, "AFFIRMATIVE",
            )
            _ensure_scope_permission(
                client, authz_base, headers, f"perm-{suffix}-edit",
                res_uuid, ["edit"], [pol_course_gv_id], scope_map, "AFFIRMATIVE",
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
            "synced_syllabi": synced_syllabi,
            "synced_courses": synced_courses,
        }


if __name__ == "__main__":
    db.wait_for_db()
    result = sync_db_to_keycloak()
    print(json.dumps(result, ensure_ascii=False, indent=2))
