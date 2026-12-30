#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
lab="$root/apps/moodle"
envfile="$lab/.env"
if [[ ${1:-} == configure ]]; then
    if [[ ! -f $envfile ]]; then bash "$lab/manage.sh" configure; fi
    exit 0
fi
dc=(docker compose -p policy-lab-moodle)
if [[ ${1:-} == config ]]; then
    dc+=(--env-file "$lab/.env.example")
elif [[ ${1:-} == down || ${1:-} == ps || ${1:-} == logs ]]; then
    # Fall back to template defaults for down/ps/logs so upgrading an older .env never blocks teardown.
    dc+=(--env-file "$lab/.env.example")
    if [[ -f $envfile ]]; then dc+=(--env-file "$envfile"); fi
elif [[ ! -f $envfile || ! -f $root/.runtime/moodle.env ]]; then
    echo 'Run make moodle or make apps first.' >&2
    exit 1
else
    dc+=(--env-file "$envfile")
fi
if [[ -f $root/.runtime/moodle.env ]]; then
    dc+=(--env-file "$root/.runtime/moodle.env")
fi
dc+=(-f "$lab/docker-compose.yml" -f "$lab/docker-compose.moodle.yml")
case "${1:-}" in
    config) exec "${dc[@]}" config --quiet ;;
    up)
        "${dc[@]}" build moodle gateway
        exec "${dc[@]}" up -d --no-build --wait --wait-timeout 600 ;;
    seed)
        "${dc[@]}" exec -T --user www-data moodle php /opt/lab.php
        exec "${dc[@]}" exec -T --user www-data moodle php /var/www/html/admin/cli/purge_caches.php ;;
    down|ps|logs) exec "${dc[@]}" "$@" ;;
    *) echo 'Usage: bash tools/moodle.sh {configure|config|up|seed|down|ps|logs}' >&2; exit 1 ;;
esac
