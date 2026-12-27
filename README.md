# Policy Lab

Policy Lab compares OPA, Cedar and Keycloak decisions for syllabus management in CTDT and course access in Moodle. Both clients use the [Decision API](services/decision-api/README.md). PostgreSQL supplies application data. [Policies](policies/README.md) and [test cases](data/cases.yaml) live in separate directories.

The local migration preserves the original DACN history. See the [migration results](docs/migration/results.md) for file checks, publication risks and outstanding runtime tests. The original history contains credentials and raw audit data. Keep local copies private and review exposure before publishing.

## Start locally

From the repository root, use Python 3, Make, Bash and Docker Compose with support for `!override`. The first command works without a Docker daemon. Startup requires Docker and access to the build dependencies.

```bash
make check
make init
make integration
make run-cases
```

Use `make ctdt` for [CTDT](apps/ctdt/README.md) only, `make moodle` for [Moodle](apps/moodle/README.md) only, or `make apps` (`make both`) to start both. Use `make down` to stop both stacks and retain volumes. See [configuration](docs/configuration.md) for ports, credentials and sample requests.

## Monitoring with Grafana

`make integration`, `make ctdt`, `make moodle`, and `make apps` start Grafana at `http://localhost:3000` (configured via `GRAFANA_PORT`). Sign in with username `admin` and the `GRAFANA_ADMIN_PASSWORD` value from your local `.env`.

Grafana connects to PostgreSQL using the read-only role `grafana_ro` (`GRAFANA_DB_PASSWORD`) and provisions two dashboards:

- **Nhật ký quyết định (IF-05 / FR-07):** summary counters (`allow`, `deny`, `error`) and recent `decision_log` records, filterable by source (`app`, `runner`), engine, and decision.
- **Độ trễ p50 / p90 / p95 (FR-08):** bar charts and tables comparing the latest `benchmark_run` per engine plus the last 30 runs. Run `make bench` to generate latency data.

Latency definitions shown in the dashboards:

- **Milestone A (Mốc A, `latency_ms`):** time spent calling the selected authorization engine.
- **Milestone B (Mốc B, `end_to_end_ms`):** time to load data from PostgreSQL and call the engine (excluding browser network time).
- **P50 / P90 / P95:** 50th, 90th, and 95th percentiles — 50%, 90%, or 95% of measured calls complete at or below that value.

### Upgrading an existing `.env` and PostgreSQL volume

`make init` preserves an existing `.env`, and PostgreSQL only runs `/docker-entrypoint-initdb.d/` scripts on a new volume. If your machine already had `.env` and `postgres-data` before Grafana was added:

1. Add `GRAFANA_ADMIN_PASSWORD`, `GRAFANA_DB_PASSWORD`, and (optionally) `GRAFANA_PORT=3000` to `.env` using random hexadecimal secrets (for example, `openssl rand -hex 16`).
2. Recreate the `postgres` container with `docker compose ... up -d` (**do not** use `docker compose restart`, because `restart` does not apply updated `.env` variables or new volume mounts), run the idempotent read-only role script, and start Grafana:

```bash
docker compose --profile integration up -d postgres
docker compose --profile integration exec -T postgres /docker-entrypoint-initdb.d/03-grafana-ro.sh
docker compose --profile integration up -d grafana
```

## Work on the project

- [Architecture](docs/architecture/README.md) and [directory guide](docs/project-structure.md)
- [Requirements](docs/srs-policy-lab.md), [initialization checklist](docs/initialization.md) and [shared data](data/README.md)
- [Verification and benchmarks](tools/README.md), [CI/CD pipeline](docs/ci-cd.md) and [source inventory](docs/migration/path-mapping.csv)
- [Contribution guide](CONTRIBUTING.md), [GitHub rules](docs/rules/github-rules.md) and [security](SECURITY.md)
- [Policy Lab license](LICENSE) and [original DACN license](docs/licenses/DACN/LICENSE)
