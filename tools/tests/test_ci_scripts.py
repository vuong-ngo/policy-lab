"""Unit tests for reusable stdlib CI helper scripts under tools/ci/."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from tools.ci.check_governance import validate_pr
from tools.ci.check_security import find_forbidden_tracked
from tools.ci.check_themes import check_keycloak_theme, check_moodle_scss
from tools.ci.detect_changes import classify_paths


class GovernanceTests(unittest.TestCase):
    def test_valid_pr_to_develop(self):
        self.assertEqual(validate_pr("develop", "feat/new-policy", "feat(opa): add rule"), [])

    def test_invalid_branch_prefix_to_develop(self):
        errors = validate_pr("develop", "feature/bad-prefix", "feat(api): add endpoint")
        self.assertTrue(any("Branch 'feature/bad-prefix'" in e for e in errors))

    def test_direct_topic_pr_to_main_rejected(self):
        errors = validate_pr("main", "feat/hotfix", "feat(api): hotfix")
        self.assertTrue(any("must come from 'develop'" in e for e in errors))

    def test_develop_to_main_accepted(self):
        self.assertEqual(validate_pr("main", "develop", "merge(release): v1.0.0"), [])

    def test_invalid_conventional_title_rejected(self):
        errors = validate_pr("develop", "fix/typo", "Update README")
        self.assertTrue(any("Conventional Commits" in e for e in errors))


class SecurityTests(unittest.TestCase):
    def test_forbidden_files_detected_and_examples_allowed(self):
        files = [
            ".env",
            ".env.example",
            "apps/ctdt/.env",
            "apps/ctdt/.env.example",
            "apps/moodle/.env.example",
            ".runtime/k6-lab-realm.json",
            "logs/audit.jsonl",
            "secrets/dev.key",
            "README.md",
        ]
        self.assertEqual(
            find_forbidden_tracked(files),
            [
                ".env",
                "apps/ctdt/.env",
                ".runtime/k6-lab-realm.json",
                "logs/audit.jsonl",
                "secrets/dev.key",
            ],
        )


class ThemeCheckTests(unittest.TestCase):
    def _write(self, root: Path, rel: str, content: str) -> None:
        target = root / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8")

    def test_keycloak_builtin_or_missing_theme_passes(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            self._write(root, "data/keycloak/realm-k6-lab.json", json.dumps({"realm": "k6-lab"}))
            self.assertEqual(check_keycloak_theme(root), [])
            self._write(
                root,
                "data/keycloak/realm-k6-lab.json",
                json.dumps({"realm": "k6-lab", "loginTheme": "keycloak.v2"}),
            )
            self.assertEqual(check_keycloak_theme(root), [])

    def test_keycloak_custom_theme_valid_and_missing_file(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            self._write(
                root,
                "data/keycloak/realm-k6-lab.json",
                json.dumps({"realm": "k6-lab", "loginTheme": "k6-portal"}),
            )
            required = (
                "theme.properties",
                "template.ftl",
                "resources/css/portal.css",
                "messages/messages_vi.properties",
                "messages/messages_en.properties",
            )
            for rel in required:
                self._write(root, f"services/keycloak/themes/k6-portal/login/{rel}", "ok\n")
            self.assertEqual(check_keycloak_theme(root), [])

            (root / "services/keycloak/themes/k6-portal/login/template.ftl").unlink()
            errors = check_keycloak_theme(root)
            self.assertEqual(len(errors), 1)
            self.assertIn("template.ftl", errors[0])

    def test_moodle_scss_unbalanced_braces_detected(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            self._write(root, "apps/moodle/config/moodle/appearance/initial.scss", "$primary: #000;\n")
            self._write(root, "apps/moodle/config/moodle/appearance/custom.scss", ".a { color: red;\n")
            errors = check_moodle_scss(root)
            self.assertEqual(len(errors), 1)
            self.assertIn("Unbalanced braces", errors[0])


class ChangeDetectionTests(unittest.TestCase):
    def test_docs_only_skips_all(self):
        self.assertEqual(
            classify_paths(["README.md", "docs/ci-cd.md"]),
            {"api": False, "cedar": False, "ctdt": False, "moodle": False, "integration": False},
        )

    def test_ctdt_only(self):
        self.assertEqual(
            classify_paths(["apps/ctdt/src/App.jsx"]),
            {"api": False, "cedar": False, "ctdt": True, "moodle": False, "integration": True},
        )

    def test_cedar_only(self):
        self.assertEqual(
            classify_paths(["services/cedar/src/main.rs"]),
            {"api": False, "cedar": True, "ctdt": False, "moodle": False, "integration": True},
        )

    def test_shared_policy_triggers_all(self):
        self.assertEqual(
            classify_paths(["policies/opa/policy.rego"]),
            {"api": True, "cedar": True, "ctdt": True, "moodle": True, "integration": True},
        )

    def test_moodle_only_skips_integration(self):
        self.assertEqual(
            classify_paths(["apps/moodle/auth_k6/auth.php"]),
            {"api": False, "cedar": False, "ctdt": False, "moodle": True, "integration": False},
        )


if __name__ == "__main__":
    unittest.main()
