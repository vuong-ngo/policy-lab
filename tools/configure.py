"""Prepare private lab credentials, client redirects and a Keycloak import."""
import json
import os
from pathlib import Path
import secrets
from tempfile import NamedTemporaryFile

ROOT = Path(__file__).resolve().parents[1]
CORE_PRIVATE = (
    "KEYCLOAK_ADMIN_PASSWORD",
    "KEYCLOAK_CLIENT_SECRET",
    "LAB_DEMO_PASSWORD",
    "LAB_ADMIN_KEY",
    "POSTGRES_PASSWORD",
)
ADDON_PRIVATE = (
    "GRAFANA_ADMIN_PASSWORD",
    "GRAFANA_DB_PASSWORD",
)
PRIVATE = CORE_PRIVATE + ADDON_PRIVATE
ADDON_DEFAULTS = {
    "GRAFANA_PORT": "3000",
    "GRAFANA_ADMIN_USER": "admin",
}


def _parse_env(path: Path) -> dict[str, str]:
    return dict(
        line.split("=", 1)
        for line in path.read_text(encoding="utf-8").splitlines()
        if "=" in line and not line.startswith("#")
    )


def _backfill_addon_keys(env: Path, settings: dict[str, str]) -> list[str]:
    """Append or fill newly introduced addon keys (e.g. Grafana) into an existing valid .env."""
    additions: dict[str, str] = {}
    for key, default in ADDON_DEFAULTS.items():
        if not settings.get(key):
            additions[key] = default
    for key in ADDON_PRIVATE:
        if not settings.get(key):
            additions[key] = secrets.token_hex(24)
    if not additions:
        return []

    lines = env.read_text(encoding="utf-8").splitlines()
    updated_keys: set[str] = set()
    for idx, line in enumerate(lines):
        if "=" in line and not line.startswith("#"):
            name = line.partition("=")[0]
            if name in additions:
                lines[idx] = f"{name}={additions[name]}"
                updated_keys.add(name)
    for key, value in additions.items():
        if key not in updated_keys:
            lines.append(f"{key}={value}")

    with NamedTemporaryFile("w", encoding="utf-8", dir=env.parent, delete=False) as tmp:
        tmp.write("\n".join(lines) + "\n")
    os.chmod(tmp.name, 0o600)
    os.replace(tmp.name, env)
    settings.update(additions)
    return list(additions)


def configure(root=ROOT):
    env = root / ".env"
    created = False
    added_keys: list[str] = []

    if not env.exists():
        created = True
        defaults = {key: secrets.token_hex(24) for key in PRIVATE}
        defaults.update(LOCAL_UID=str(os.getuid()), LOCAL_GID=str(os.getgid()))
        with os.fdopen(os.open(env, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as out:
            for line in (root / ".env.example").read_text(encoding="utf-8").splitlines():
                name = line.partition("=")[0]
                print(f"{name}={defaults[name]}" if name in defaults else line, file=out)

    settings = _parse_env(env)
    missing_core = [key for key in CORE_PRIVATE if not settings.get(key)]
    if missing_core:
        missing_all = [key for key in PRIVATE if not settings.get(key)]
        raise SystemExit("Existing .env preserved. Fill in " + ", ".join(missing_all))

    if not created:
        added_keys = _backfill_addon_keys(env, settings)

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

    realm = json.loads((root / "data/keycloak/realm-k6-lab.json").read_text(encoding="utf-8"))
    clients = {c["clientId"]: c for c in realm["clients"]}
    api = clients["k6-decision-api"]
    api["authorizationSettings"] = json.loads(
        (root / "policies/keycloak/authorization.json").read_text(encoding="utf-8")
    )
    api["secret"] = settings["KEYCLOAK_CLIENT_SECRET"]
    for user in realm["users"]:
        user["credentials"] = [
            {"type": "password", "temporary": False, "value": settings["LAB_DEMO_PASSWORD"]}
        ]
    for client, port, path in (
        ("k6-demo-app", "CTDT_PORT", "/*"),
        ("k6-moodle", "MOODLE_PORT", "/auth/k6/callback.php"),
    ):
        origins = [f"http://{host}:{settings[port]}" for host in ("localhost", "127.0.0.1")]
        entry = clients[client]
        entry["redirectUris"] = [origin + path for origin in origins]
        entry["webOrigins"] = origins
        if client == "k6-demo-app":
            entry["attributes"]["post.logout.redirect.uris"] = "##".join(entry["redirectUris"])

    # The private parent protects the file on the host. Keycloak runs as a different UID.
    with NamedTemporaryFile("w", encoding="utf-8", dir=runtime, delete=False) as tmp:
        json.dump(realm, tmp, ensure_ascii=False)
    os.chmod(tmp.name, 0o644)
    os.replace(tmp.name, runtime / "k6-lab-realm.json")
    with (runtime / "ctdt.env").open("w", encoding="utf-8") as output:
        print("LAB_CTDT_PORT=" + settings["CTDT_PORT"], file=output)
        print("KEYCLOAK_PUBLIC_URL=http://localhost:" + settings["KEYCLOAK_PORT"], file=output)
        print("MOODLE_URL=http://localhost:" + settings["MOODLE_PORT"], file=output)
        print("LAB_MODE=" + settings.get("LAB_MODE", "true"), file=output)
    with (runtime / "moodle.env").open("w", encoding="utf-8") as output:
        print("LAB_MOODLE_PORT=" + settings["MOODLE_PORT"], file=output)
        print("KEYCLOAK_PUBLIC_URL=http://localhost:" + settings["KEYCLOAK_PORT"], file=output)

    return {
        "created": created,
        "added_keys": added_keys,
        "ports": {
            "ctdt": settings["CTDT_PORT"],
            "moodle": settings["MOODLE_PORT"],
            "keycloak": settings["KEYCLOAK_PORT"],
            "grafana": settings.get("GRAFANA_PORT", "3000"),
        },
        "users": {
            "keycloak_admin": settings.get("KEYCLOAK_ADMIN_USERNAME", "lab-admin"),
            "grafana_admin": settings.get("GRAFANA_ADMIN_USER", "admin"),
        },
    }


def _print_summary(info: dict) -> None:
    if info["created"]:
        print("Local lab configuration created in .env (mode 0600); secrets are not printed.")
    elif info["added_keys"]:
        print(
            "Existing .env preserved; auto-filled missing keys: "
            + ", ".join(info["added_keys"])
            + "."
        )
    else:
        print("Local lab configuration ready. Existing .env preserved.")

    ports = info["ports"]
    users = info["users"]
    print(
        f"  CTDT (http://localhost:{ports['ctdt']}) & Moodle SSO (http://localhost:{ports['moodle']}): "
        "demo users -> LAB_DEMO_PASSWORD in .env"
    )
    print(
        f"  Keycloak Admin (http://localhost:{ports['keycloak']}): "
        f"{users['keycloak_admin']} -> KEYCLOAK_ADMIN_PASSWORD in .env"
    )
    print(
        f"  Grafana (http://localhost:{ports['grafana']}): "
        f"{users['grafana_admin']} -> GRAFANA_ADMIN_PASSWORD in .env"
    )
    print(
        "  Inspect local passwords: "
        "grep -E '^(KEYCLOAK_ADMIN_|LAB_DEMO_PASSWORD|LAB_ADMIN_KEY|GRAFANA_ADMIN_)' .env"
    )


if __name__ == "__main__":
    _print_summary(configure())
