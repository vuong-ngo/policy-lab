import json
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory
import unittest

from tools.configure import ADDON_PRIVATE, CORE_PRIVATE, PRIVATE, ROOT, configure


class ConfigureTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        for path in (
            ".env.example",
            "data/keycloak/realm-k6-lab.json",
            "policies/keycloak/authorization.json",
        ):
            (self.root / path).parent.mkdir(parents=True, exist_ok=True)
            copyfile(ROOT / path, self.root / path)

    def test_init_is_private_and_idempotent(self):
        info = configure(self.root)
        self.assertTrue(info["created"])
        self.assertEqual(info["added_keys"], [])
        env = self.root / ".env"
        original = env.read_text()
        self.assertEqual(env.stat().st_mode & 0o777, 0o600)

        second = configure(self.root)
        self.assertFalse(second["created"])
        self.assertEqual(second["added_keys"], [])
        self.assertEqual(env.read_text(), original)

        values = dict(line.split("=", 1) for line in original.splitlines() if "=" in line)
        self.assertEqual(len({values[k] for k in PRIVATE}), len(PRIVATE))
        self.assertEqual(values["GRAFANA_ADMIN_USER"], "admin")
        self.assertEqual(values["GRAFANA_PORT"], "3000")

        runtime = self.root / ".runtime"
        ctdt_env = (runtime / "ctdt.env").read_text()
        self.assertIn("LAB_CTDT_PORT=8082", ctdt_env)
        self.assertIn("KEYCLOAK_PUBLIC_URL=http://localhost:8080", ctdt_env)
        self.assertIn("MOODLE_URL=http://localhost:8081", ctdt_env)
        self.assertIn("LAB_MODE=true", ctdt_env)
        self.assertIn(
            "KEYCLOAK_PUBLIC_URL=http://localhost:8080",
            (runtime / "moodle.env").read_text(),
        )
        self.assertEqual(runtime.stat().st_mode & 0o777, 0o700)
        realm = json.loads((runtime / "k6-lab-realm.json").read_text())
        self.assertEqual(len(realm["users"]), 6)
        for user in realm["users"]:
            self.assertEqual(user["credentials"][0]["value"], values["LAB_DEMO_PASSWORD"])
        clients = {c["clientId"]: c for c in realm["clients"]}
        self.assertEqual(clients["k6-decision-api"]["secret"], values["KEYCLOAK_CLIENT_SECRET"])
        self.assertIn("policies", clients["k6-decision-api"]["authorizationSettings"])
        self.assertIn(
            "http://localhost:8081/auth/k6/callback.php",
            clients["k6-moodle"]["redirectUris"],
        )
        self.assertIn("http://localhost:8082/*", clients["k6-demo-app"]["redirectUris"])

    def test_existing_core_env_auto_backfills_missing_grafana_keys(self):
        env = self.root / ".env"
        legacy_lines = [
            "MOODLE_PORT=8081",
            "CTDT_PORT=8082",
            "KEYCLOAK_PORT=8080",
            "KEYCLOAK_ADMIN_USERNAME=lab-admin",
            *[f"{key}=existing_{idx}" for idx, key in enumerate(CORE_PRIVATE, start=1)],
            "GRAFANA_ADMIN_PASSWORD=",
        ]
        env.write_text("\n".join(legacy_lines) + "\n", encoding="utf-8")

        info = configure(self.root)
        self.assertFalse(info["created"])
        self.assertEqual(
            set(info["added_keys"]),
            {"GRAFANA_PORT", "GRAFANA_ADMIN_USER", *ADDON_PRIVATE},
        )
        self.assertEqual(env.stat().st_mode & 0o777, 0o600)

        values = dict(line.split("=", 1) for line in env.read_text().splitlines() if "=" in line)
        for idx, key in enumerate(CORE_PRIVATE, start=1):
            self.assertEqual(values[key], f"existing_{idx}")
        self.assertEqual(values["GRAFANA_PORT"], "3000")
        self.assertEqual(values["GRAFANA_ADMIN_USER"], "admin")
        self.assertEqual(len(values["GRAFANA_ADMIN_PASSWORD"]), 48)
        self.assertEqual(len(values["GRAFANA_DB_PASSWORD"]), 48)
        self.assertNotEqual(values["GRAFANA_ADMIN_PASSWORD"], values["GRAFANA_DB_PASSWORD"])

        # Subsequent run must be idempotent
        snapshot = env.read_text()
        again = configure(self.root)
        self.assertEqual(again["added_keys"], [])
        self.assertEqual(env.read_text(), snapshot)

    def test_incomplete_existing_config_is_preserved(self):
        env = self.root / ".env"
        env.write_text("CTDT_PORT=9000\n")
        with self.assertRaises(SystemExit):
            configure(self.root)
        self.assertEqual(env.read_text(), "CTDT_PORT=9000\n")
