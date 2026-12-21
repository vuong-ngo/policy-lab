"""Validate Moodle Boost SCSS structure and optional custom Keycloak loginTheme."""
import json
import sys
from pathlib import Path
from typing import List

ROOT = Path(__file__).resolve().parents[2]
BUILT_IN_KEYCLOAK_THEMES = {"base", "keycloak", "keycloak.v2"}


def check_keycloak_theme(root: Path = ROOT) -> List[str]:
    errors: List[str] = []
    realm_path = root / "data/keycloak/realm-k6-lab.json"
    realm = json.loads(realm_path.read_text(encoding="utf-8"))
    theme = realm.get("loginTheme")
    if not theme or theme in BUILT_IN_KEYCLOAK_THEMES:
        print(f"[INFO] Keycloak uses built-in loginTheme ({theme or 'default'}); skipping custom theme file check.")
        return errors

    base = root / "services/keycloak/themes" / theme / "login"
    required = (
        "theme.properties",
        "template.ftl",
        "resources/css/portal.css",
        "messages/messages_vi.properties",
        "messages/messages_en.properties",
    )
    for rel in required:
        target = base / rel
        if not target.is_file():
            errors.append(f"Missing Keycloak theme file for '{theme}': {target.relative_to(root)}")

    if not errors:
        print(f"[PASS] Custom Keycloak loginTheme '{theme}' files verified.")
    return errors


def check_moodle_scss(root: Path = ROOT) -> List[str]:
    errors: List[str] = []
    for rel in (
        "apps/moodle/config/moodle/appearance/initial.scss",
        "apps/moodle/config/moodle/appearance/custom.scss",
    ):
        target = root / rel
        if not target.is_file():
            errors.append(f"Missing Moodle stylesheet: {rel}")
            continue
        text = target.read_text(encoding="utf-8")
        if not text.strip():
            errors.append(f"Empty Moodle stylesheet: {rel}")
        if text.count("{") != text.count("}"):
            errors.append(f"Unbalanced braces in Moodle stylesheet: {rel}")

    if not errors:
        print("[PASS] Moodle Boost SCSS structure verified.")
    return errors


def main() -> int:
    errors = check_keycloak_theme(ROOT) + check_moodle_scss(ROOT)
    if errors:
        for err in errors:
            print(f"::error::{err}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
