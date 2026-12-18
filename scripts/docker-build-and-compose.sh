#!/usr/bin/env bash
# Build images and manage the Docker Compose stack in code/docker-compose.yml.
# Set COMPOSE_FILE to use another file, for example infrastructure/docker/docker-compose.yml.
set -euo pipefail
# shellcheck source=lib/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/common.sh"

COMPOSE_FILE="${COMPOSE_FILE:-$CODE_DIR/docker-compose.yml}"

usage() {
    cat <<EOF2
Usage: $(basename "$0") <command> [service...]

  build [service...]   Build images with Compose (correct build contexts)
  start [service...]   Start (and build if needed) in the background
  all                  build, then start
  stop                 Stop and remove the containers (volumes are kept)
  status               Show container status

Compose file: $COMPOSE_FILE
EOF2
}

cmd="${1:-}"
case "$cmd" in
    -h | --help | help)
        usage
        exit 0
        ;;
    "")
        usage >&2
        exit 1
        ;;
esac
shift

need_cmd docker
[[ -f "$COMPOSE_FILE" ]] || die "Compose file not found: $COMPOSE_FILE"
dc() { compose -f "$COMPOSE_FILE" "$@"; }

case "$cmd" in
    build)
        run dc build "$@"
        ;;
    start)
        [[ -f "$(dirname "$COMPOSE_FILE")/.env" ]] ||
            log WARNING "No .env next to the Compose file; development defaults are used. Copy .env.example to .env and set secrets."
        run dc up -d --build "$@"
        ;;
    all)
        run dc build
        run dc up -d
        ;;
    stop)
        run dc down
        ;;
    status)
        dc ps
        ;;
    *)
        log ERROR "Unknown command: $cmd"
        usage >&2
        exit 1
        ;;
esac
log SUCCESS "'$cmd' finished."
