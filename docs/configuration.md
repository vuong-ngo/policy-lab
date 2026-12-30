# Local configuration

[Project home](../README.md) · [Architecture](architecture/README.md) · [Verification](../tools/README.md)

Run commands from the root. Use Python 3.10+, Bash, Make and Docker Compose with support for `!override`. Use Docker with Linux containers for startup. The [Makefile](../Makefile) selects the [Compose profiles](../docker-compose.yml).

## Prepare the lab

1. Run `make check` to validate configuration and fixtures without starting containers.
2. Run `make init` to generate the ignored `.env`, private Keycloak import, and CTDT/Moodle overrides (`.runtime/ctdt.env`, `.runtime/moodle.env`). It fills in the [template](../.env.example) on first use, automatically backfills newly added Grafana keys (`GRAFANA_PORT`, `GRAFANA_ADMIN_USER`, `GRAFANA_ADMIN_PASSWORD`, `GRAFANA_DB_PASSWORD`) into an existing valid `.env` without overwriting existing passwords, and preserves incomplete manual files untouched.
3. Choose `DEFAULT_ENGINE` from `opa`, `cedar` and `keycloak`. Edit ports before first startup. Run `make init` again after edits to refresh the import. Keycloak imports a new realm on first startup. For an existing volume, reconcile changes in the running realm as well.
4. Start the desired profile. Use `localhost` for browser login so the issuer matches the API configuration. The lab runner endpoint (`POST /authorize`) is only enabled when `LAB_MODE=true` (returns `404` when `LAB_MODE=false`) and should stay on loopback.

The Keycloak administrator uses `KEYCLOAK_ADMIN_USERNAME` and `KEYCLOAK_ADMIN_PASSWORD`. The six synthetic users share `LAB_DEMO_PASSWORD`. Use `LAB_ADMIN_KEY` only for lab administration. Grafana uses `GRAFANA_ADMIN_USER` (default `admin`) with `GRAFANA_ADMIN_PASSWORD` and queries PostgreSQL via the read-only role `grafana_ro` (`GRAFANA_DB_PASSWORD`). On a machine with an existing `.env` and PostgreSQL volume, run `make init` to backfill the Grafana keys into `.env`, recreate `postgres` with `docker compose --profile integration up -d postgres` (do not use `restart`), then run `make migrate` and `docker compose --profile integration up -d grafana`. Keep `.env`, `.runtime/`, `apps/ctdt/.env`, `apps/moodle/.env`, logs and expanded Compose output private.

## Profiles

| Command | Services |
|---|---|
| `make up` | OPA and Keycloak |
| `make integration` | Adds PostgreSQL, Cedar, the Decision API and Grafana, then runs `make migrate` and `make sync` |
| `make ctdt` | Integration stack plus standalone CTDT Compose project (`policy-lab-ctdt`) |
| `make moodle` | Integration stack plus standalone Moodle Compose project (`policy-lab-moodle`) |
| `make apps` | Integration stack with both CTDT and Moodle |
| `make migrate` | Runs idempotent SQL migrations in `services/postgres/migrations/` and `03-grafana-ro.sh` |
| `make sync` | Synchronizes PostgreSQL users, syllabi, courses and active enrollments to Keycloak AuthZ |
| `make down` | Stop core, CTDT and Moodle projects and keep volumes |
| `make purge` | Stop core, CTDT and Moodle projects and delete Docker volumes (keeps local `.env`) |
| `make clean-purge` | Full factory reset: stop all stacks, delete Docker volumes, caches, `.runtime/` and local `.env` files |

CTDT (`policy-lab-ctdt`, `bash tools/ctdt.sh ps`) and Moodle (`policy-lab-moodle`, `bash tools/moodle.sh ps`) each run as their own standalone 3-tier Compose project (own PostgreSQL DB, backend, and Nginx gateway) and connect to `policy-lab_default` solely to verify Keycloak OIDC tokens and call `POST http://decision-api:8000/api/authorize`. The Decision API writes to `.runtime/logs/`. The runner reads fixtures and logs and writes reports under `evidence/`.

## Addresses

| Component | Variable | Host port | Internal address |
|---|---|---:|---|
| Moodle gateway | `MOODLE_PORT` | 8081 | `gateway:8080` on the Moodle network |
| CTDT | `CTDT_PORT` | 8082 | `ctdt:80` |
| Decision API | `DECISION_API_PORT` | 8000 | `decision-api:8000` |
| OPA | `OPA_PORT` | 8181 | `opa:8181` |
| Cedar | `CEDAR_PORT` | 8282 | `cedar:8182` |
| Keycloak | `KEYCLOAK_PORT` | 8080 | `keycloak:8080` |
| Grafana | `GRAFANA_PORT` | 3000 | `grafana:3000` |

## Sample requests

After `make integration`, use these commands from the host with the default port. They exercise the shared API directly, without requiring either UI.

```bash
curl -sS -H 'Content-Type: application/json' --data-binary @apps/moodle/request.json http://127.0.0.1:8000/authorize
curl -sS -H 'Content-Type: application/json' --data-binary @apps/ctdt/request.json http://127.0.0.1:8000/authorize
```

The [Moodle example](../apps/moodle/request.json) corresponds to LM01. The [CTDT example](../apps/ctdt/request.json) corresponds to CT01. Both explicitly select OPA and expect `allow` in the baseline. The sample files omit expected answers. Use the [single case table](../data/cases.yaml) for acceptance testing.
