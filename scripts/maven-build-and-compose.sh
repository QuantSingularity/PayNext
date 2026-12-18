#!/usr/bin/env bash
# Build the Java services with Maven, then build and start the Compose stack in code/.
# Pass --with-frontend to also build the web app.
set -euo pipefail
# shellcheck source=lib/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/common.sh"

with_frontend=false
case "${1:-}" in
    "") ;;
    --with-frontend) with_frontend=true ;;
    -h | --help)
        echo "Usage: $(basename "$0") [--with-frontend]"
        exit 0
        ;;
    *) die "Unknown option: $1" ;;
esac

need_cmd mvn docker
[[ -f "$CODE_DIR/docker-compose.yml" ]] || die "Missing $CODE_DIR/docker-compose.yml"

section "Building the Java services"
run mvn_backend clean package -DskipTests

if $with_frontend; then
    need_cmd npm
    section "Building the web app"
    (
        cd "$WEB_DIR"
        run npm ci --legacy-peer-deps
        CI=false run npm run build
    )
fi

section "Starting the stack"
run compose -f "$CODE_DIR/docker-compose.yml" up --build -d --wait
log SUCCESS "Build and start-up finished."
