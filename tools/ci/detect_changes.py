"""Detect affected Policy Lab components from changed repository paths."""
import os
import subprocess
import sys
from pathlib import Path
from typing import Dict, Iterable, List

ROOT = Path(__file__).resolve().parents[2]

SHARED_PREFIXES = (
    ".github/",
    "tools/ci/",
    "data/",
    "policies/",
)
SHARED_FILES = {
    "Makefile",
    "docker-compose.yml",
    ".env.example",
}

API_PREFIXES = (
    "services/decision-api/",
    "services/postgres/",
    "services/keycloak/",
    "tools/runner/",
)
API_FILES = {
    "pytest.ini",
}


def _all_true() -> Dict[str, bool]:
    return {
        "api": True,
        "cedar": True,
        "ctdt": True,
        "moodle": True,
        "integration": True,
    }


def classify_paths(paths: Iterable[str]) -> Dict[str, bool]:
    normalized = [p.strip().lstrip("./") for p in paths if p.strip()]
    shared = any(p in SHARED_FILES or p.startswith(SHARED_PREFIXES) for p in normalized)
    if shared:
        return _all_true()

    api = any(p in API_FILES or p.startswith(API_PREFIXES) for p in normalized)
    cedar = any(p.startswith("services/cedar/") for p in normalized)
    ctdt = any(p == "tools/ctdt.sh" or p.startswith("apps/ctdt/") for p in normalized)
    moodle = any(p == "tools/moodle.sh" or p.startswith("apps/moodle/") for p in normalized)
    opa = any(p.startswith("services/opa/") for p in normalized)
    integration = api or cedar or ctdt or opa

    return {
        "api": api,
        "cedar": cedar,
        "ctdt": ctdt,
        "moodle": moodle,
        "integration": integration,
    }


def changed_files_from_env() -> List[str] | None:
    event_name = os.environ.get("EVENT_NAME", "")
    base_sha = os.environ.get("BASE_SHA", "")
    head_sha = os.environ.get("HEAD_SHA", "")

    if event_name != "pull_request" or not base_sha or not head_sha:
        return None

    try:
        out = subprocess.check_output(
            ["git", "diff", "--name-only", f"{base_sha}...{head_sha}"],
            cwd=ROOT,
            text=True,
            stderr=subprocess.PIPE,
        )
    except (subprocess.CalledProcessError, FileNotFoundError):
        return None

    return out.splitlines()


def main() -> int:
    paths = changed_files_from_env()
    result = _all_true() if paths is None else classify_paths(paths)

    lines = [f"{key}={'true' if val else 'false'}" for key, val in result.items()]
    github_output = os.environ.get("GITHUB_OUTPUT")
    if github_output:
        with open(github_output, "a", encoding="utf-8") as fh:
            for line in lines:
                fh.write(line + "\n")

    print("[INFO] Component change matrix:", ", ".join(lines))
    if paths is None:
        print("[INFO] Non-PR or diff unavailable; running all component jobs.")
    else:
        print(f"[INFO] Classified {len(paths)} changed file(s).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
