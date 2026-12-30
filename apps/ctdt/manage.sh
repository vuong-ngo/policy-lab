#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
usage() { echo 'Usage: bash manage.sh {configure|config [--example]|up|test|status|logs|down|purge --volumes}'; }
case "${1:-help}" in
help | -h | --help)
    usage; exit 0
    ;;
configure)
    python3 "$HERE/scripts/configure.py"; exit
    ;;
config)
    case "${2:-}" in
    '')
        envfile="$HERE/.env"
        [[ -f "$envfile" ]] || envfile="$HERE/.env.example"
        ;;
    --example) envfile="$HERE/.env.example" ;;
    *)
        usage >&2; exit 1
        ;;
    esac
    exec docker compose --env-file "$envfile" -f "$HERE/docker-compose.yml" config --quiet
    ;;
purge) [[ "$#" == 2 && "$2" == --volumes ]] || {
    usage >&2; exit 1
} ;;
up | test | status | logs | down) ;;
*)
    usage >&2; exit 1
    ;;
esac
[[ -f "$HERE/.env" ]] || {
    echo "Create the local configuration with: bash $HERE/manage.sh configure" >&2; exit 1
}
dc=(docker compose --env-file "$HERE/.env" -f "$HERE/docker-compose.yml")
case "$1" in
up)
    "${dc[@]}" build backend ctdt
    "${dc[@]}" up -d --no-build --wait
    ;;
test)
    port="$(grep -E '^CTDT_PORT=' "$HERE/.env" | tail -n 1 | cut -d= -f2- || true)"
    python3 "$HERE/scripts/check-http.py" "http://localhost:${port:-8082}"
    ;;
status) "${dc[@]}" ps -a ;;
logs) "${dc[@]}" logs --tail=100 ;;
down) "${dc[@]}" down ;;
purge) "${dc[@]}" down --volumes ;;
esac
