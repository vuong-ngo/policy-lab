import json
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory
import unittest

from tools.configure import configure, ROOT, PRIVATE


class ConfigureTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        for path in (".env.example", "data/keycloak/realm-k6-lab.json", "policies/keycloak/authorization.json"):
            (self.root / path).parent.mkdir(parents=True, exist_ok=True)
            copyfile(ROOT / path, self.root / path)

    def test_init_is_private_and_idempotent(self):
        configure(self.root)
        env = self.root / ".env"
        original = env.read_text()
        self.assertEqual(env.stat().st_mode & 0o777, 0o600)
        configure(self.root)
        self.assertEqual(env.read_text(), original)
        values = dict(line.split("=", 1) for line in original.splitlines() if "=" in line)
        self.assertEqual(len({values[k] for k in PRIVATE}), len(PRIVATE))
        runtime = self.root / ".runtime"
        self.assertIn("KEYCLOAK_PUBLIC_URL=http://localhost:8080", (runtime / "moodle.env").read_text())
        self.assertEqual(runtime.stat().st_mode & 0o777, 0o700)
        realm = json.loads((runtime / "k6-lab-realm.json").read_text())
        self.assertEqual(len(realm["users"]), 6)
        for user in realm["users"]:
            self.assertEqual(user["credentials"][0]["value"], values["LAB_DEMO_PASSWORD"])
        clients = {c["clientId"]: c for c in realm["clients"]}
        self.assertEqual(clients["k6-decision-api"]["secret"], values["KEYCLOAK_CLIENT_SECRET"])
        self.assertIn("policies", clients["k6-decision-api"]["authorizationSettings"])
        self.assertIn("http://localhost:8081/auth/k6/callback.php", clients["k6-moodle"]["redirectUris"])
        self.assertIn("http://localhost:8082/*", clients["k6-demo-app"]["redirectUris"])

    def test_incomplete_existing_config_is_preserved(self):
        env = self.root / ".env"
        env.write_text("CTDT_PORT=9000\n")
        with self.assertRaises(SystemExit):
            configure(self.root)
        self.assertEqual(env.read_text(), "CTDT_PORT=9000\n")
