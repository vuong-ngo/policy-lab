"""Check the integrated stack without starting Docker containers."""
import json
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[2]


def compose(*args):
    return json.loads(subprocess.check_output(
        ["docker", "compose", *args, "config", "--format", "json"], cwd=ROOT))


class ComposeTests(unittest.TestCase):
    def test_separate_network_and_public_ports(self):
        main = compose("--env-file", ".env.example", "--profile", "*")
        ctdt = compose("-p", "policy-lab-ctdt", "--env-file", "apps/ctdt/.env.example",
                       "-f", "apps/ctdt/docker-compose.yml", "-f", "apps/ctdt/docker-compose.ctdt.yml")
        lms = compose("-p", "policy-lab-moodle", "--env-file", "apps/moodle/.env.example",
                      "-f", "apps/moodle/docker-compose.yml", "-f", "apps/moodle/docker-compose.moodle.yml")
        self.assertEqual(main["name"], "policy-lab")
        self.assertEqual(ctdt["name"], "policy-lab-ctdt")
        self.assertEqual(ctdt["networks"]["default"]["name"], main["networks"]["default"]["name"])
        self.assertTrue(ctdt["networks"]["default"]["external"])
        self.assertEqual(ctdt["services"]["backend"]["environment"]["K6_API_URL"], "http://decision-api:8000")
        self.assertEqual(lms["networks"]["default"]["name"], main["networks"]["default"]["name"])
        self.assertTrue(lms["networks"]["default"]["external"])
        self.assertEqual(lms["services"]["moodle"]["environment"]["K6_API_URL"], "http://decision-api:8000")
        expected = {"ctdt": "8082", "keycloak": "8080", "opa": "8181", "cedar": "8282",
                    "decision-api": "8000", "gateway": "8081", "grafana": "3000"}
        services = {**main["services"], **ctdt["services"], **lms["services"]}
        ports = {name: str(p["published"]) for name, svc in services.items() for p in svc.get("ports", [])}
        self.assertEqual(ports, expected)
        self.assertEqual(ctdt["services"]["ctdt"]["ports"][0]["host_ip"], "127.0.0.1")
        self.assertEqual(lms["services"]["gateway"]["ports"][0]["host_ip"], "127.0.0.1")

    def test_runner_can_only_read_audit_and_cases(self):
        services = compose("--env-file", ".env.example", "--profile", "*")["services"]
        volumes = {m["target"]: m for m in services["runner"]["volumes"]}
        self.assertTrue(volumes["/app/data"]["read_only"])
        self.assertTrue(volumes["/app/logs"]["read_only"])
        self.assertFalse(volumes["/app/evidence"].get("read_only", False))
        self.assertNotIn("/app/data", [m["target"] for m in services["decision-api"]["volumes"]])
        self.assertNotIn("KEYCLOAK_ADMIN_PASSWORD", services["runner"]["environment"])

    def test_app_launchers_syntax_and_flag_forwarding(self):
        for rel in ("tools/ctdt.sh", "tools/moodle.sh"):
            script = ROOT / rel
            subprocess.run(["bash", "-n", str(script)], check=True)
            content = script.read_text(encoding="utf-8")
            self.assertIn('down|ps|logs) exec "${dc[@]}" "$@" ;;', content, rel)
