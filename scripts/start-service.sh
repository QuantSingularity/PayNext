#!/usr/bin/env bash
# Run one Java service in the foreground from the JAR Maven built.
# Use paynext.sh to run services in the background.
set -euo pipefail
# shellcheck source=lib/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/common.sh"

usage() {
    cat <<EOF2
Usage: $(basename "$0") <service-name> [--port N]

Starts a service from backend/<service>/target/*.jar until you press Ctrl+C.
Build first with: scripts/paynext.sh build <service>

Services: ${BACKEND_SERVICES[*]}
EOF2
}

[[ $# -ge 1 ]] || {
    usage >&2
    exit 1
}
case "$1" in -h | --help)
    usage
    exit 0
    ;;
esac

svc="$1"
shift
is_backend_service "$svc" || die "Unknown service: $svc"
port="${BACKEND_PORTS[$svc]}"
if [[ "${1:-}" == "--port" ]]; then
    [[ "${2:-}" =~ ^[0-9]+$ ]] || die "--port needs a number."
    port="$2"
fi

need_cmd java
jar="$(find_jar "$svc")" || die "No JAR found for $svc. Build it first: scripts/paynext.sh build $svc"
port_open "$port" && die "Port $port is already in use."

log INFO "Starting $svc on port $port from $jar"
cd "$BACKEND_DIR/$svc"
exec java -jar "$jar" --server.port="$port"
