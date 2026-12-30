"""Host-side CTDT configuration, 3-tier Compose, Dockerfile, Nginx, DB seed and syntax tests."""

from __future__ import annotations

import json
from pathlib import Path
import py_compile
import shutil
import sqlite3
import subprocess
import tempfile
import unittest

LAB = Path(__file__).resolve().parents[1]
REPO = LAB.parents[1]


class CtdtConfigurationTests(unittest.TestCase):
    def test_private_env_generation_and_no_overwrite(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            (folder / "scripts").mkdir()
            shutil.copyfile(LAB / "scripts/configure.py", folder / "scripts/configure.py")
            shutil.copyfile(LAB / ".env.example", folder / ".env.example")
            command = ["python3", str(folder / "scripts/configure.py")]
            subprocess.run(command, check=True, capture_output=True)

            env_path = folder / ".env"
            before = env_path.read_bytes()
            self.assertEqual(env_path.stat().st_mode & 0o777, 0o600)
            values = dict(
                line.split("=", 1)
                for line in before.decode("utf-8").splitlines()
                if "=" in line and not line.startswith("#")
            )
            self.assertEqual(values["CTDT_PORT"], "8082")
            self.assertNotEqual(values["POSTGRES_PASSWORD"], "replace-for-lab")
            self.assertGreaterEqual(len(values["POSTGRES_PASSWORD"]), 40)

            second = subprocess.run(command, capture_output=True)
            self.assertNotEqual(second.returncode, 0)
            self.assertEqual(before, env_path.read_bytes())

    def test_standalone_and_integrated_compose_topology(self):
        standalone = json.loads(
            subprocess.check_output(
                [
                    "docker",
                    "compose",
                    "--env-file",
                    str(LAB / ".env.example"),
                    "-f",
                    str(LAB / "docker-compose.yml"),
                    "config",
                    "--format",
                    "json",
                ]
            )
        )
        self.assertEqual(standalone["name"], "ctdt-lab")
        services = standalone["services"]
        self.assertEqual(set(services.keys()), {"db", "backend", "ctdt"})
        self.assertTrue(standalone["networks"]["backend"]["internal"])
        self.assertEqual(set(services["db"]["networks"]), {"backend"})
        self.assertEqual(set(services["backend"]["networks"]), {"backend"})
        self.assertEqual(set(services["ctdt"]["networks"]), {"entry", "backend"})
        self.assertNotIn("ports", services["db"])
        self.assertNotIn("ports", services["backend"])
        self.assertEqual(
            services["backend"]["depends_on"]["db"]["condition"],
            "service_healthy",
        )
        self.assertEqual(
            services["ctdt"]["depends_on"]["backend"]["condition"],
            "service_healthy",
        )
        self.assertEqual(services["backend"]["build"]["dockerfile"], "docker/backend.Dockerfile")
        self.assertEqual(services["ctdt"]["build"]["dockerfile"], "docker/app.Dockerfile")
        for svc_name in ("backend", "ctdt"):
            build = services[svc_name]["build"]
            self.assertTrue((Path(build["context"]) / build["dockerfile"]).is_file())

        integrated = json.loads(
            subprocess.check_output(
                [
                    "docker",
                    "compose",
                    "-p",
                    "policy-lab-ctdt",
                    "--env-file",
                    str(LAB / ".env.example"),
                    "-f",
                    str(LAB / "docker-compose.yml"),
                    "-f",
                    str(LAB / "docker-compose.ctdt.yml"),
                    "config",
                    "--format",
                    "json",
                ]
            )
        )
        self.assertEqual(integrated["name"], "policy-lab-ctdt")
        self.assertEqual(integrated["networks"]["default"]["name"], "policy-lab_default")
        self.assertTrue(integrated["networks"]["default"]["external"])
        self.assertEqual(
            integrated["services"]["backend"]["environment"]["K6_API_URL"],
            "http://decision-api:8000",
        )
        self.assertEqual(
            set(integrated["services"]["backend"]["networks"]),
            {"backend", "default"},
        )
        self.assertEqual(integrated["services"]["ctdt"]["ports"][0]["host_ip"], "127.0.0.1")

    def test_postgres_seed_matches_canonical_syllabi(self):
        data = json.loads((REPO / "data/data.json").read_text(encoding="utf-8"))
        with sqlite3.connect(":memory:") as conn:
            schema = (LAB / "config/postgres/01-schema.sql").read_text(encoding="utf-8")
            conn.executescript(schema.replace("NOW()", "CURRENT_TIMESTAMP"))
            conn.executescript((LAB / "config/postgres/02-seed.sql").read_text(encoding="utf-8"))
            rows = set(conn.execute("SELECT id, khoa_ma FROM syllabus"))
        self.assertEqual(rows, {(sid, s["khoa"]) for sid, s in data["syllabi"].items()})

    def test_dockerfiles_and_nginx_proxy_to_ctdt_backend(self):
        app_df = (LAB / "docker/app.Dockerfile").read_text(encoding="utf-8")
        for expected_path in (
            "config/nginx/nginx.conf",
            "container/entrypoint.sh",
            "index.html",
            "vite.config.js",
        ):
            self.assertIn(expected_path, app_df)
            self.assertTrue((LAB / expected_path).is_file(), expected_path)

        backend_df = (LAB / "docker/backend.Dockerfile").read_text(encoding="utf-8")
        self.assertIn("backend/requirements.txt", backend_df)
        self.assertIn("backend/ctdt_api/", backend_df)
        self.assertTrue((LAB / "backend/requirements.txt").is_file())
        self.assertTrue((LAB / "backend/ctdt_api/main.py").is_file())

        nginx_conf = (LAB / "config/nginx/nginx.conf").read_text(encoding="utf-8")
        self.assertIn("resolver 127.0.0.11", nginx_conf)
        self.assertIn("http://backend:8001", nginx_conf)
        self.assertNotIn("decision-api", nginx_conf)
        self.assertIn("location /api/", nginx_conf)
        self.assertIn("location = /env-config.js", nginx_conf)

    def test_shell_and_python_script_syntax(self):
        for rel in ("manage.sh", "container/entrypoint.sh"):
            subprocess.run(["bash", "-n", str(LAB / rel)], check=True)
        py_files = (
            "scripts/configure.py",
            "scripts/check-http.py",
            "backend/ctdt_api/__init__.py",
            "backend/ctdt_api/db.py",
            "backend/ctdt_api/auth.py",
            "backend/ctdt_api/authz_client.py",
            "backend/ctdt_api/models.py",
            "backend/ctdt_api/main.py",
            "backend/tests/test_backend_api.py",
        )
        with tempfile.TemporaryDirectory() as temp:
            for idx, rel in enumerate(py_files):
                py_compile.compile(
                    str(LAB / rel), cfile=str(Path(temp) / f"m{idx}.pyc"), doraise=True
                )


if __name__ == "__main__":
    unittest.main()
