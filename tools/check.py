"""Check the shared fixture, service wiring and source syntax without installing packages."""
import ast
import json
from pathlib import Path
import subprocess
import sqlite3

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return json.loads((ROOT / path).read_text())


def check():
    for folder in ("services", "apps", "tools", "policies", "data"):
        for p in (ROOT / folder).rglob("*"):
            if any(part in {"node_modules", "target", "dist", ".venv"} for part in p.parts):
                continue
            if p.suffix == ".py":
                tree = ast.parse(p.read_text(), filename=str(p))
                for node in ast.walk(tree):
                    if not isinstance(node, ast.ImportFrom) or not node.module:
                        continue
                    package = node.module.split(".")[0]
                    if package in {"app", "services", "tools"}:
                        base = ROOT / "services/decision-api" if package == "app" else ROOT
                        module = base.joinpath(*node.module.split("."))
                        assert module.is_dir() or module.with_suffix(".py").is_file(), (p, node.module)
            if p.suffix == ".json":
                read(p)
    data = read("data/data.json")
    realm = read("data/keycloak/realm-k6-lab.json")
    assert all("secret" not in c for c in realm["clients"])
    assert all("credentials" not in u for u in realm["users"])
    assert {u["username"] for u in realm["users"]} == set(data["users"])
    for u in realm["users"]:
        fact = data["users"][u["username"]]
        assert fact["role"] in u["realmRoles"]
        assert u["groups"] == ["/KHOA_" + fact["khoa"]]
    authz = read("policies/keycloak/authorization.json")
    assert {r["name"] for r in authz["resources"]} == set(data["syllabi"]) | set(data["courses"])
    policies = {p["name"]: p["config"] for p in authz["policies"]}
    for cid, course in data["courses"].items():
        suffix = cid.removeprefix("LMS-").lower()
        assert set(course["enrolled"]).isdisjoint(course["unenrolled"])
        for field, role in (("instructors", "gv"), ("enrolled", "sv")):
            assert sorted(json.loads(policies[f"pol-{role}-{suffix}"]["users"])) == sorted(course[field])
    # Exercise the portable INSERTs against a temporary relational model.
    with sqlite3.connect(":memory:") as db:
        schema = (ROOT / "services/postgres/schema.sql").read_text()
        db.executescript(schema.split("CREATE TABLE IF NOT EXISTS decision_log")[0].replace("NOW()", "CURRENT_TIMESTAMP"))
        db.executescript((ROOT / "services/postgres/seed.sql").read_text())
        def rows(query):
            return set(db.execute(query))
        assert rows("SELECT username, role, khoa_ma FROM app_user") == {
            (uid, u["role"], u["khoa"]) for uid, u in data["users"].items()}
        assert rows("SELECT username, khoa_ma FROM user_khoa_phu") == {
            (uid, k) for uid, u in data["users"].items() for k in u.get("khoa_phu", [])}
        assert rows("SELECT id, khoa_ma FROM syllabus") == {
            (sid, s["khoa"]) for sid, s in data["syllabi"].items()}
        assert rows("SELECT course_id, username FROM course_instructor") == {
            (cid, u) for cid, c in data["courses"].items() for u in c["instructors"]}
        assert rows("SELECT course_id, username, status FROM enrollment") == {
            (cid, u, status) for cid, c in data["courses"].items()
            for k, status in (("enrolled", "active"), ("unenrolled", "cancelled")) for u in c[k]}
    for sample in ("ctdt", "moodle"):
        req = read(f"apps/{sample}/request.json")
        assert req["subject"] in data["users"]
        assert req["resource"]["id"] in {r["name"] for r in authz["resources"]}
    cfg = json.loads(subprocess.check_output(
        ["docker", "compose", "--profile", "*", "config", "--format", "json"], cwd=ROOT))
    services = cfg["services"]
    assert set(services) == {"postgres", "opa", "keycloak", "cedar", "decision-api", "runner", "grafana"}
    assert cfg["name"] == "policy-lab"
    assert {s for s, svc in services.items() if any(
        mount["target"] == "/app/data" for mount in svc.get("volumes", [])
    )} == {"runner"}
    assert services["runner"]["environment"]["API_URL"] == "http://decision-api:8000"
    ctdt_cfg = json.loads(subprocess.check_output(
        ["docker", "compose", "-p", "policy-lab-ctdt", "--env-file", "apps/ctdt/.env.example",
         "-f", "apps/ctdt/docker-compose.yml", "-f", "apps/ctdt/docker-compose.ctdt.yml",
         "config", "--format", "json"], cwd=ROOT))
    assert ctdt_cfg["name"] == "policy-lab-ctdt"
    assert set(ctdt_cfg["services"]) == {"db", "backend", "ctdt"}
    for svc in (*services.values(), *ctdt_cfg["services"].values()):
        for port in svc.get("ports", []):
            assert port["host_ip"] == "127.0.0.1"
        if "build" in svc:
            assert (Path(svc["build"]["context"]) / svc["build"].get("dockerfile", "Dockerfile")).is_file()
        for mount in svc.get("volumes", []):
            if mount["type"] == "bind" and ".runtime" not in Path(mount["source"]).parts:
                assert Path(mount["source"]).exists(), mount["source"]
    print("Source syntax, fixtures, Keycloak mappings and Compose paths checked.")


if __name__ == "__main__":
    check()
