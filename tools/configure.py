"""Prepare private lab credentials, client redirects and a Keycloak import."""
import json
import os
from pathlib import Path
import secrets
from tempfile import NamedTemporaryFile

ROOT = Path(__file__).resolve().parents[1]
PRIVATE = ("KEYCLOAK_ADMIN_PASSWORD", "KEYCLOAK_CLIENT_SECRET", "LAB_DEMO_PASSWORD",
           "LAB_ADMIN_KEY", "POSTGRES_PASSWORD", "GRAFANA_ADMIN_PASSWORD", "GRAFANA_DB_PASSWORD")


def configure(root=ROOT):
    env = root / ".env"
    if not env.exists():
        defaults = {key: secrets.token_hex(24) for key in PRIVATE}
        defaults.update(LOCAL_UID=str(os.getuid()), LOCAL_GID=str(os.getgid()))
        with os.fdopen(os.open(env, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as out:
            for line in (root / ".env.example").read_text().splitlines():
                name = line.partition("=")[0]
                print(f"{name}={defaults[name]}" if name in defaults else line, file=out)

    settings = dict(line.split("=", 1) for line in env.read_text().splitlines()
                    if "=" in line and not line.startswith("#"))
    missing = [key for key in PRIVATE if not settings.get(key)]
    if missing:
        raise SystemExit("Existing .env preserved. Fill in " + ", ".join(missing))
    for name in ("CTDT_PORT", "MOODLE_PORT", "KEYCLOAK_PORT"):
        if not 1 <= int(settings[name]) <= 65535:
            raise SystemExit(f"Invalid {name}")
    if "GRAFANA_PORT" in settings and not 1 <= int(settings["GRAFANA_PORT"]) <= 65535:
        raise SystemExit("Invalid GRAFANA_PORT")
    runtime = root / ".runtime"
    runtime.mkdir(mode=0o700, exist_ok=True)
    runtime.chmod(0o700)
    (runtime / "logs").mkdir(exist_ok=True)
    for i in range(1, 9):
        (root / "evidence" / f"FR-{i:02}").mkdir(parents=True, exist_ok=True)

    realm = json.loads((root / "data/keycloak/realm-k6-lab.json").read_text())
    clients = {c["clientId"]: c for c in realm["clients"]}
    api = clients["k6-decision-api"]
    api["authorizationSettings"] = json.loads((root / "policies/keycloak/authorization.json").read_text())
    api["secret"] = settings["KEYCLOAK_CLIENT_SECRET"]
    for user in realm["users"]:
        user["credentials"] = [{"type": "password", "temporary": False, "value": settings["LAB_DEMO_PASSWORD"]}]
    for client, port, path in (("k6-demo-app", "CTDT_PORT", "/*"),
                               ("k6-moodle", "MOODLE_PORT", "/auth/k6/callback.php")):
        origins = [f"http://{host}:{settings[port]}" for host in ("localhost", "127.0.0.1")]
        entry = clients[client]
        entry["redirectUris"] = [origin + path for origin in origins]
        entry["webOrigins"] = origins
        if client == "k6-demo-app":
            entry["attributes"]["post.logout.redirect.uris"] = "##".join(entry["redirectUris"])
    # The private parent protects the file on the host. Keycloak runs as a different UID.
    with NamedTemporaryFile("w", dir=runtime, delete=False) as tmp:
        json.dump(realm, tmp, ensure_ascii=False)
    os.chmod(tmp.name, 0o644)
    os.replace(tmp.name, runtime / "k6-lab-realm.json")
    with (runtime / "moodle.env").open("w") as output:
        print("LAB_MOODLE_PORT=" + settings["MOODLE_PORT"], file=output)
        print("KEYCLOAK_PUBLIC_URL=http://localhost:" + settings["KEYCLOAK_PORT"], file=output)


if __name__ == "__main__":
    configure()
    print("Local lab configuration ready. Existing .env preserved.")
