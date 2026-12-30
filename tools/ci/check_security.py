"""Check repository privacy, tracked secrets, realm template hygiene, and NFR-01."""
import fnmatch
import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Iterable, List

ROOT = Path(__file__).resolve().parents[2]

FORBIDDEN_GLOBS = (
    ".env",
    ".env.*",
    "apps/ctdt/.env",
    "apps/moodle/.env",
    ".runtime/*",
    "*.key",
    "*.pem",
    "*.crt",
    "*.jsonl",
    "docs/specifications/originals/*",
    "apps/moodle/config.php",
    "apps/moodle/moodledata/*",
    "data/keycloak/realm-*.secrets.json",
)
ALLOWED_EXCEPTIONS = {
    ".env.example",
    "apps/ctdt/.env.example",
    "apps/moodle/.env.example",
}
NFR01_PATTERNS = (
    re.compile(r"stu\.edu\.vn", re.I),
    re.compile(r"DH52\d{6}"),
)
NFR01_SCAN_ROOTS = ("apps", "services", "policies", "tools", "data", ".github")
NFR01_SKIP_FILES = {
    "services/decision-api/tests/test_nfr.py",
    "tools/ci/check_security.py",
}


def find_forbidden_tracked(tracked_files: Iterable[str]) -> List[str]:
    bad: List[str] = []
    for path in tracked_files:
        if path in ALLOWED_EXCEPTIONS:
            continue
        if any(fnmatch.fnmatch(path, pat) for pat in FORBIDDEN_GLOBS):
            bad.append(path)
    return bad


def check_realm_template(root: Path = ROOT) -> List[str]:
    errors: List[str] = []
    realm_path = root / "data/keycloak/realm-k6-lab.json"
    realm = json.loads(realm_path.read_text(encoding="utf-8"))
    for client in realm.get("clients", []):
        if "secret" in client:
            errors.append(f"Client '{client.get('clientId')}' embeds a secret in realm template")
    for user in realm.get("users", []):
        if "credentials" in user:
            errors.append(f"User '{user.get('username')}' embeds credentials in realm template")
    return errors


def check_nfr01(tracked_files: Iterable[str], root: Path = ROOT) -> List[str]:
    errors: List[str] = []
    for rel in tracked_files:
        if rel in NFR01_SKIP_FILES or not rel.startswith(NFR01_SCAN_ROOTS):
            continue
        target = root / rel
        if not target.is_file():
            continue
        text = target.read_text(encoding="utf-8", errors="ignore")
        for pat in NFR01_PATTERNS:
            if pat.search(text):
                errors.append(f"NFR-01 forbidden pattern '{pat.pattern}' found in {rel}")
    return errors


def main() -> int:
    tracked = subprocess.check_output(["git", "ls-files"], cwd=ROOT, text=True).splitlines()
    errors: List[str] = []

    bad_files = find_forbidden_tracked(tracked)
    if bad_files:
        errors.append("Forbidden sensitive/runtime files tracked in Git: " + ", ".join(bad_files))

    errors.extend(check_realm_template(ROOT))
    errors.extend(check_nfr01(tracked, ROOT))

    if errors:
        for err in errors:
            print(f"::error::{err}")
        return 1

    print(f"[PASS] Security, privacy, realm & NFR-01 checks passed ({len(tracked)} tracked files).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
