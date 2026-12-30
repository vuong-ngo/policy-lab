# CTDT sample

> See [local configuration](../../docs/configuration.md) for browser URLs, credentials and service prerequisites.

[Project home](../../README.md) · [Configuration](../../docs/configuration.md) · [Decision contract](../../services/decision-api/README.md)

CTDT is the curriculum management sample for FR-01 and FR-02. Use the [sample request](request.json) to review CT01.

## Integration boundary

Map the local syllabus to its shared resource ID. For CT01, the subject is `gv_cntt_01` and the resource is `DC-CNTT-001`. Derive the subject from the lab session. Ask the Decision API before reading or modifying a syllabus, including direct update requests.

| Operation | Action | Cases |
|---|---|---|
| Edit a syllabus in the primary department | `edit` | CT01 |
| View a syllabus in the primary department | `view` | CT02 |
| Edit across departments | `edit` | CT03, CT04 |
| Attempt to edit as a student | `edit` | CT05 |
| Edit in a secondary department | `edit` | CT06 (`deny` — primary department only) |

Use `resource.type = syllabus`. The authorization service resolves department membership from [shared facts](../../data/README.md). Keep the department comparison out of the application.

## Local startup

Run `make ctdt` and open http://localhost:8082. CTDT mirrors the standalone 3-tier architecture of [Moodle](../moodle/README.md):

- `docker-compose.yml` & `docker-compose.ctdt.yml` — standalone `ctdt-lab` stack (`db` PostgreSQL + `backend` FastAPI + `ctdt` Nginx gateway) and Policy Lab override (`policy-lab-ctdt`, connecting `backend` to `policy-lab_default` with `K6_API_URL=http://decision-api:8000`)
- `backend/ctdt_api/` — standalone FastAPI syllabus service backed by CTDT's own PostgreSQL database (`pgdata`), verifying Keycloak RS256 JWTs (`K6_ISSUER`/`K6_BACKCHANNEL`) and delegating every `view`/`edit` decision to Policy Lab via `POST /api/authorize` (External PEP)
- `docker/backend.Dockerfile` & `docker/app.Dockerfile` — separate images for the FastAPI backend and the Vite + Nginx gateway
- `config/postgres/` (`01-schema.sql`, `02-seed.sql`) & `config/nginx/nginx.conf` — isolated syllabus database schema/seed and Nginx proxy to `backend:8001`
- `container/entrypoint.sh` — gateway entrypoint generating `env-config.js`
- `scripts/` (`configure.py`, `check-http.py`) & `manage.sh` — host-side configuration and HTTP health check (`bash manage.sh {configure|config|up|test|status|logs|down|purge --volumes}`)
- `tests/test_ctdt.py` & `backend/tests/test_backend_api.py` — host-side configuration, 3-tier Compose, Dockerfile, Nginx, DB seed and syntax tests (`make test-ctdt`) plus FastAPI backend & External PEP unit tests (`make test-ctdt-api`)

Use `bash tools/ctdt.sh {configure|config|up|test|down|ps|logs}` from the repository root to control the integrated `policy-lab-ctdt` project. CTDT displays and edits the 9-section university syllabus template within the `view`/`edit` authorization scope; decision logs and latency dashboards live separately in [Grafana](../../services/grafana/README.md) at http://localhost:3000.

Use [the request example](../../docs/configuration.md#sample-requests) to test the lab endpoint directly.
