# Grafana monitoring

[Project home](../../README.md) · [Configuration](../../docs/configuration.md) · [Verification](../../tools/README.md)

`make integration`, `make ctdt`, `make moodle`, and `make apps` start Grafana at `http://localhost:3000` (configured via `GRAFANA_PORT` in [`.env.example`](../../.env.example)). Sign in with `GRAFANA_ADMIN_USER` (default `admin`) and the `GRAFANA_ADMIN_PASSWORD` value from your local `.env`.

Grafana queries PostgreSQL through the read-only role `grafana_ro` (`GRAFANA_DB_PASSWORD`), created by [`03-grafana-ro.sh`](../postgres/03-grafana-ro.sh) with `SELECT` access on `decision_log` and `benchmark_run`.

## Dashboards

Provisioning files under [`provisioning/dashboards/`](provisioning/dashboards/) load two read-only dashboards:

- **Nhật ký quyết định (IF-05 / FR-07):** summary counters (`allow`, `deny`, `error`) and the latest 200 `decision_log` records, filterable by source (`app`, `runner`), engine, and decision.
- **Độ trễ p50 / p90 / p95 (FR-08):** bar charts and tables comparing the latest `benchmark_run` per engine plus the last 30 runs. Run `make bench` to generate latency data.

### Latency definitions

- **Milestone A (Mốc A, `latency_ms`):** time spent calling the selected authorization engine.
- **Milestone B (Mốc B, `end_to_end_ms`):** time to load data from PostgreSQL and call the engine (excluding browser network time).
- **P50 / P90 / P95:** 50th, 90th, and 95th percentiles — 50%, 90%, or 95% of measured calls complete at or below that value.

## Upgrading an existing `.env` and PostgreSQL volume

`make init` preserves existing passwords in `.env` and automatically backfills any missing Grafana keys (`GRAFANA_PORT`, `GRAFANA_ADMIN_USER`, `GRAFANA_ADMIN_PASSWORD`, `GRAFANA_DB_PASSWORD`). Because PostgreSQL only runs `/docker-entrypoint-initdb.d/` scripts on a new volume, if your machine already had `postgres-data` before Grafana was added:

1. Run `make init` to backfill the missing Grafana keys into `.env`.
2. Recreate the `postgres` container with `docker compose ... up -d` (**do not** use `docker compose restart`, because `restart` does not apply updated `.env` variables or new volume mounts), run `make migrate` (or `03-grafana-ro.sh`), and start Grafana:

```bash
docker compose --profile integration up -d postgres
docker compose --profile integration exec -T postgres /docker-entrypoint-initdb.d/03-grafana-ro.sh
docker compose --profile integration up -d grafana
```
