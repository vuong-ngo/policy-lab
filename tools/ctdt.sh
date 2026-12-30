#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
lab="$root/apps/ctdt"
envfile="$lab/.env"
if [[ ${1:-} == configure ]]; then
    if [[ ! -f $envfile ]]; then bash "$lab/manage.sh" configure; fi
    exit 0
fi
dc=(docker compose -p policy-lab-ctdt)
if [[ ${1:-} == config ]]; then
    dc+=(--env-file "$lab/.env.example")
elif [[ ${1:-} == down || ${1:-} == ps || ${1:-} == logs ]]; then
    # Fall back to template defaults for down/ps/logs so upgrading an older .env never blocks teardown.
    dc+=(--env-file "$lab/.env.example")
    if [[ -f $envfile ]]; then dc+=(--env-file "$envfile"); fi
elif [[ ! -f $envfile || ! -f $root/.runtime/ctdt.env ]]; then
    echo 'Run make ctdt or make apps first.' >&2
    exit 1
else
    dc+=(--env-file "$envfile")
fi
if [[ -f $root/.runtime/ctdt.env ]]; then
    dc+=(--env-file "$root/.runtime/ctdt.env")
fi
dc+=(-f "$lab/docker-compose.yml" -f "$lab/docker-compose.ctdt.yml")
case "${1:-}" in
    config) exec "${dc[@]}" config --quiet ;;
    up)
        "${dc[@]}" build backend ctdt
        exec "${dc[@]}" up -d --no-build --wait ;;
    test)
        port="$(grep -E '^LAB_CTDT_PORT=' "$root/.runtime/ctdt.env" | tail -n 1 | cut -d= -f2- || true)"
        exec python3 "$lab/scripts/check-http.py" "http://localhost:${port:-8082}" ;;
    down|ps|logs) exec "${dc[@]}" "$@" ;;
    *) echo 'Usage: bash tools/ctdt.sh {configure|config|up|test|down|ps|logs}' >&2; exit 1 ;;
esac
