#!/usr/bin/env bash
# Clean, build or run one service (or all) of the PayNext stack.
set -euo pipefail
# shellcheck source=lib/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/common.sh"

usage() {
    cat <<EOF2
Usage: $(basename "$0") <clean|build|run> <service|all>

  clean   Java: mvn clean.  Web and mobile: remove node_modules, build and dist.
  build   Java: Maven build.  ML: Docker image.  Web and mobile: npm build.
  run     Java and ML: docker compose up (code/docker-compose.yml).
          Web and mobile: development server in the foreground.

Backend:  ${BACKEND_SERVICES[*]}
ML:       ${ML_SERVICES[*]}
Frontend: ${FRONTEND_SERVICES[*]}
Use "all" for every service the command supports. Images use the names from the Helm chart.
EOF2
}

clean_backend() {
    need_cmd mvn
    if [[ "$1" == "all" ]]; then
        run mvn_backend clean
    else
        run mvn_backend -pl "$1" clean
    fi
}

build_backend() {
    need_cmd mvn
    if [[ "$1" == "all" ]]; then
        run mvn_backend clean install -DskipTests
    else
        run mvn_backend -pl "$1" -am clean install -DskipTests
    fi
}

frontend_dir() {
    case "$1" in
        web-frontend) echo "$WEB_DIR" ;;
        mobile-frontend) echo "$MOBILE_DIR" ;;
    esac
}

clean_frontend() {
    local dir
    dir="$(frontend_dir "$1")"
    log INFO "Cleaning $1"
    rm -rf "$dir/node_modules" "$dir/build" "$dir/dist"
}

build_frontend() {
    need_cmd npm
    local dir script="build"
    dir="$(frontend_dir "$1")"
    [[ "$1" == "mobile-frontend" ]] && script="build:web"
    (
        cd "$dir"
        run npm ci --legacy-peer-deps
        CI=false run npm run "$script"
    )
}

run_frontend() {
    need_cmd npm
    local dir
    dir="$(frontend_dir "$1")"
    (
        cd "$dir"
        [[ -d node_modules ]] || run npm ci --legacy-peer-deps
        if [[ "$1" == "web-frontend" ]]; then
            exec npm start
        else
            exec npx expo start
        fi
    )
}

run_compose_service() {
    need_cmd docker
    if [[ "$1" == "all" ]]; then
        run compose -f "$CODE_DIR/docker-compose.yml" up -d --build
    else
        run compose -f "$CODE_DIR/docker-compose.yml" up -d --build "$1"
    fi
}

do_all() {
    local action="$1" svc
    section "$action: everything this command supports"
    case "$action" in
        clean)
            clean_backend all
            for svc in "${FRONTEND_SERVICES[@]}"; do clean_frontend "$svc"; done
            ;;
        build)
            build_backend all
            need_cmd docker
            for svc in "${ML_SERVICES[@]}"; do build_image "$svc" latest; done
            for svc in "${FRONTEND_SERVICES[@]}"; do build_frontend "$svc"; done
            ;;
        run)
            run_compose_service all
            log INFO "Start the web or mobile app separately: $(basename "$0") run web-frontend"
            ;;
    esac
}

main() {
    case "${1:-}" in -h | --help)
        usage
        exit 0
        ;;
    esac
    [[ $# -eq 2 ]] || {
        usage >&2
        exit 1
    }
    local cmd="$1" svc="$2"
    case "$cmd" in clean | build | run) ;; *) die "Unknown command '$cmd'. Use clean, build or run." ;; esac

    if [[ "$svc" == "all" ]]; then
        do_all "$cmd"
    elif is_backend_service "$svc"; then
        case "$cmd" in
            clean) clean_backend "$svc" ;;
            build) build_backend "$svc" ;;
            run) run_compose_service "$svc" ;;
        esac
    elif is_ml_service "$svc"; then
        case "$cmd" in
            clean) die "ML services have nothing to clean." ;;
            build)
                need_cmd docker
                build_image "$svc" latest
                ;;
            run) run_compose_service "$svc" ;;
        esac
    elif is_frontend_service "$svc"; then
        case "$cmd" in
            clean) clean_frontend "$svc" ;;
            build) build_frontend "$svc" ;;
            run) run_frontend "$svc" ;;
        esac
    else
        log ERROR "Unknown service: $svc"
        usage >&2
        exit 1
    fi
    log SUCCESS "'$cmd $svc' finished."
}

main "$@"
