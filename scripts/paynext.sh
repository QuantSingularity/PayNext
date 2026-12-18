#!/usr/bin/env bash
# Build, start, stop and list the Java services without Docker Compose.
# Needs Java 17+, Maven, and MySQL, Redis and Kafka running (see code/README.md).
set -euo pipefail
# shellcheck source=lib/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/common.sh"

LOG_DIR="$BACKEND_DIR/logs"
PID_DIR="$BACKEND_DIR/pids"
START_TIMEOUT="${START_TIMEOUT:-150}" # seconds to wait for a port

usage() {
    cat <<EOF2
Usage: $(basename "$0") <command> [service]

Commands:
  build [service]     Build one service (with common-module) or all
  start [service]     Start one service or all, in dependency order
  stop [service]      Stop one service or all
  restart [service]   Stop, then start
  list                Show PID, port and status of every service

Services: ${BACKEND_SERVICES[*]}

Environment:
  RUN_TESTS=1      Run unit tests during 'build' (skipped by default)
  START_TIMEOUT    Seconds to wait for a service port (default 150)

Logs go to $LOG_DIR and PIDs to $PID_DIR.
EOF2
}

check_service() {
    is_backend_service "$1" || {
        log ERROR "Unknown service: $1"
        usage >&2
        exit 1
    }
}

build_services() {
    local svc="${1:-}" skip="-DskipTests"
    [[ "${RUN_TESTS:-0}" == "1" ]] && skip=""
    if [[ -n "$svc" ]]; then
        section "Building $svc"
        # -am also builds common-module, so a clean machine needs no extra step.
        run mvn_backend -pl "$svc" -am clean install ${skip:+"$skip"}
    else
        section "Building all services"
        run mvn_backend clean install ${skip:+"$skip"}
    fi
    log SUCCESS "Build finished."
}

start_service() {
    local svc="$1" jar pid waited=0
    local port="${BACKEND_PORTS[$svc]}"
    local pidfile="$PID_DIR/$svc.pid" logfile="$LOG_DIR/$svc.log"

    if pid_running "$pidfile"; then
        log INFO "$svc is already running (PID $(<"$pidfile"))."
        return 0
    fi
    rm -f "$pidfile"

    jar="$(find_jar "$svc")" || die "No JAR found for $svc. Build it first: $(basename "$0") build $svc"
    port_open "$port" && die "Port $port is already in use; cannot start $svc."

    log INFO "Starting $svc on port $port..."
    (
        cd "$BACKEND_DIR/$svc"
        nohup java -jar "$jar" --server.port="$port" >"$logfile" 2>&1 &
        echo $! >"$pidfile"
    )
    pid="$(<"$pidfile")"

    while ! port_open "$port"; do
        if ! kill -0 "$pid" 2>/dev/null; then
            rm -f "$pidfile"
            log ERROR "$svc exited during start-up. Last log lines:"
            tail -n 15 "$logfile" >&2 || true
            exit 1
        fi
        if ((waited >= START_TIMEOUT)); then
            kill "$pid" 2>/dev/null || true
            rm -f "$pidfile"
            die "$svc did not open port $port within ${START_TIMEOUT}s. See $logfile"
        fi
        sleep 2
        waited=$((waited + 2))
    done
    log SUCCESS "$svc is up on port $port (PID $pid)."
}

stop_service() {
    local svc="$1" pid waited=0
    local pidfile="$PID_DIR/$svc.pid"
    if [[ ! -f "$pidfile" ]]; then
        log INFO "$svc is not running."
        return 0
    fi
    pid="$(<"$pidfile")"
    if ! kill -0 "$pid" 2>/dev/null; then
        log WARNING "$svc: removing stale PID file ($pid)."
        rm -f "$pidfile"
        return 0
    fi
    log INFO "Stopping $svc (PID $pid)..."
    kill "$pid"
    while kill -0 "$pid" 2>/dev/null; do
        if ((waited >= 30)); then
            log WARNING "$svc ignored SIGTERM; sending SIGKILL."
            kill -9 "$pid" 2>/dev/null || true
            break
        fi
        sleep 1
        waited=$((waited + 1))
    done
    rm -f "$pidfile"
    log SUCCESS "$svc stopped."
}

list_services() {
    local svc pid status
    printf '%-22s %-8s %-6s %s\n' SERVICE PID PORT STATUS
    for svc in "${BACKEND_SERVICES[@]}"; do
        pid="-"
        status="stopped"
        if [[ -f "$PID_DIR/$svc.pid" ]]; then
            pid="$(<"$PID_DIR/$svc.pid")"
            if kill -0 "$pid" 2>/dev/null; then
                status="running"
            else
                status="stale PID file"
            fi
        elif port_open "${BACKEND_PORTS[$svc]}"; then
            status="port in use (not started by this script)"
        fi
        printf '%-22s %-8s %-6s %s\n' "$svc" "$pid" "${BACKEND_PORTS[$svc]}" "$status"
    done
}

each_service() { # each_service ACTION [service]
    local action="$1" svc="${2:-}" s
    if [[ -n "$svc" ]]; then
        check_service "$svc"
        "$action" "$svc"
    elif [[ "$action" == "stop_service" ]]; then
        for ((i = ${#BACKEND_SERVICES[@]} - 1; i >= 0; i--)); do
            stop_service "${BACKEND_SERVICES[$i]}"
        done
    else
        for s in "${BACKEND_SERVICES[@]}"; do "$action" "$s"; done
    fi
}

main() {
    local cmd="${1:-}"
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
    [[ $# -le 2 ]] || {
        usage >&2
        exit 1
    }
    mkdir -p "$LOG_DIR" "$PID_DIR"
    case "$cmd" in
        build)
            need_cmd mvn
            [[ -z "${2:-}" ]] || check_service "$2"
            build_services "${2:-}"
            ;;
        start)
            need_cmd java
            each_service start_service "${2:-}"
            ;;
        stop) each_service stop_service "${2:-}" ;;
        restart)
            need_cmd java
            each_service stop_service "${2:-}"
            each_service start_service "${2:-}"
            ;;
        list | status)
            [[ -z "${2:-}" ]] || die "'$cmd' takes no arguments."
            list_services
            ;;
        *)
            log ERROR "Unknown command: $cmd"
            usage >&2
            exit 1
            ;;
    esac
}

main "$@"
