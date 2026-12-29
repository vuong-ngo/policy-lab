#!/bin/sh
set -eu

: "${GRAFANA_DB_PASSWORD:?GRAFANA_DB_PASSWORD is required}"

psql -v ON_ERROR_STOP=1 \
  --username "$POSTGRES_USER" \
  --dbname "$POSTGRES_DB" \
  --set=grafana_pwd="$GRAFANA_DB_PASSWORD" <<'EOSQL'
SELECT format(
  'CREATE ROLE grafana_ro LOGIN PASSWORD %L',
  :'grafana_pwd'
)
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'grafana_ro')
\gexec

SELECT format(
  'ALTER ROLE grafana_ro WITH LOGIN PASSWORD %L',
  :'grafana_pwd'
)
\gexec

GRANT CONNECT ON DATABASE k6_authz TO grafana_ro;
GRANT USAGE ON SCHEMA public TO grafana_ro;
GRANT SELECT ON TABLE decision_log, benchmark_run TO grafana_ro;
EOSQL
