#!/usr/bin/env bash
# Shared helpers for the PayNext scripts. Source this file; do not run it.
# shellcheck shell=bash
# shellcheck disable=SC2034  # variables here are used by the scripts that source this file

if [[ -n "${PAYNEXT_COMMON_LOADED:-}" ]]; then
    return 0
fi
PAYNEXT_COMMON_LOADED=1

if ((BASH_VERSINFO[0] < 4)); then
    echo "These scripts need bash 4 or newer (macOS: brew install bash)." >&2
    exit 1
fi

# ---------------------------------------------------------------------------
# Locations. Everything is resolved from the location of the scripts, so the
# scripts work from any directory.
# ---------------------------------------------------------------------------
SCRIPTS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_ROOT="$(cd "$SCRIPTS_DIR/.." && pwd)"
CODE_DIR="$REPO_ROOT/code"
BACKEND_DIR="$CODE_DIR/backend"
ML_DIR="$CODE_DIR/ml-services"
WEB_DIR="$REPO_ROOT/web-frontend"
MOBILE_DIR="$REPO_ROOT/mobile-frontend"
INFRA_DIR="$REPO_ROOT/infrastructure"
CHART_DIR="$INFRA_DIR/kubernetes"

# ---------------------------------------------------------------------------
# Services
# ---------------------------------------------------------------------------
BACKEND_SERVICES=(eureka-server api-gateway user-service payment-service notification-service)
ML_SERVICES=(
    fraud-detection-service anomaly-detection-service churn-prediction-service
    recommendation-service categorization-service credit-scoring-service
    data-analytics-service
)
FRONTEND_SERVICES=(web-frontend mobile-frontend)

# Host ports used when a Java service runs outside Docker (see code/docker-compose.yml).
declare -A BACKEND_PORTS=(
    [eureka-server]=8001
    [api-gateway]=8002
    [user-service]=8003
    [payment-service]=8004
    [notification-service]=8005
)

in_list() {
    local needle="$1"
    shift
    local item
    for item in "$@"; do
        [[ "$item" == "$needle" ]] && return 0
    done
    return 1
}
is_backend_service() { in_list "$1" "${BACKEND_SERVICES[@]}"; }
is_ml_service() { in_list "$1" "${ML_SERVICES[@]}"; }
is_frontend_service() { in_list "$1" "${FRONTEND_SERVICES[@]}"; }

# ---------------------------------------------------------------------------
# Output
# ---------------------------------------------------------------------------
if [[ -t 1 && -z "${NO_COLOR:-}" ]]; then
    C_GREEN=$'\033[0;32m'
    C_BLUE=$'\033[0;34m'
    C_RED=$'\033[0;31m'
    C_YELLOW=$'\033[1;33m'
    C_OFF=$'\033[0m'
else
    C_GREEN="" C_BLUE="" C_RED="" C_YELLOW="" C_OFF=""
fi

log() {
    local level="$1" color="" stream=1
    shift
    case "$level" in
        INFO) color="$C_BLUE" ;;
        SUCCESS) color="$C_GREEN" ;;
        WARNING) color="$C_YELLOW" ;;
        ERROR)
            color="$C_RED"
            stream=2
            ;;
    esac
    printf '%s [%s%s%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$color" "$level" "$C_OFF" "$*" >&"$stream"
}

section() {
    log INFO "== $* =="
}

die() {
    log ERROR "$*"
    exit 1
}

command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# need_cmd tool [tool...]: stop with one message listing every missing tool.
need_cmd() {
    local missing=() tool
    for tool in "$@"; do
        command_exists "$tool" || missing+=("$tool")
    done
    if ((${#missing[@]} > 0)); then
        die "Required tool(s) not found: ${missing[*]}"
    fi
}

# run COMMAND [ARGS...]: print and run a command, stopping the script if it fails.
# The command is run directly (never through eval), so arguments are not re-parsed.
run() {
    log INFO "Running: $*"
    "$@" || {
        local code=$?
        die "Command failed (exit $code): $*"
    }
}

# ---------------------------------------------------------------------------
# Tooling
# ---------------------------------------------------------------------------
# compose ARGS...: Docker Compose v2 if present, otherwise the v1 binary.
compose() {
    if docker compose version >/dev/null 2>&1; then
        docker compose "$@"
    elif command_exists docker-compose; then
        docker-compose "$@"
    else
        die "Docker Compose is not installed."
    fi
}

mvn_backend() {
    mvn -B -f "$BACKEND_DIR/pom.xml" "$@"
}

# find_jar SERVICE: path of the runnable JAR Maven produced, or fail.
find_jar() {
    local dir="$BACKEND_DIR/$1/target" jar
    [[ -d "$dir" ]] || return 1
    for jar in "$dir"/*.jar; do
        [[ -e "$jar" ]] || continue
        case "$jar" in
            *-sources.jar | *-javadoc.jar | *-tests.jar | *-plain.jar) continue ;;
        esac
        printf '%s\n' "$jar"
        return 0
    done
    return 1
}

port_open() {
    (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null
}

# pid_running PIDFILE: true when the file exists and its process is alive.
pid_running() {
    local file="$1" pid
    [[ -f "$file" ]] || return 1
    pid="$(<"$file")"
    [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null
}

# ---------------------------------------------------------------------------
# Container images. Names match infrastructure/kubernetes/values.yaml:
#   backend  -> <ns>/backend-<service>
#   ML       -> <ns>/ml-<service>
#   web      -> <ns>/frontend-fintech-payment
# ---------------------------------------------------------------------------
IMAGE_NAMESPACE="${IMAGE_NAMESPACE:-elte-thesis}"

image_repo() {
    local svc="$1"
    if is_backend_service "$svc"; then
        echo "$IMAGE_NAMESPACE/backend-$svc"
    elif is_ml_service "$svc"; then
        echo "$IMAGE_NAMESPACE/ml-$svc"
    elif [[ "$svc" == "web-frontend" ]]; then
        echo "$IMAGE_NAMESPACE/frontend-fintech-payment"
    else
        return 1
    fi
}

# build_image SERVICE TAG: the Dockerfiles expect the parent folder as build context.
build_image() {
    local svc="$1" tag="$2" repo
    repo="$(image_repo "$svc")" || die "No image defined for '$svc'."
    if is_backend_service "$svc"; then
        run docker build -f "$BACKEND_DIR/$svc/Dockerfile" -t "$repo:$tag" "$BACKEND_DIR"
    elif is_ml_service "$svc"; then
        run docker build -f "$ML_DIR/$svc/Dockerfile" -t "$repo:$tag" "$ML_DIR"
    else
        run docker build -f "$WEB_DIR/Dockerfile" -t "$repo:$tag" "$WEB_DIR"
    fi
}

all_image_services() {
    printf '%s\n' "${BACKEND_SERVICES[@]}" "${ML_SERVICES[@]}" web-frontend
}

# set_project_root DIR: point every path at another checkout of the project.
set_project_root() {
    REPO_ROOT="$(cd "$1" && pwd)"
    CODE_DIR="$REPO_ROOT/code"
    BACKEND_DIR="$CODE_DIR/backend"
    ML_DIR="$CODE_DIR/ml-services"
    WEB_DIR="$REPO_ROOT/web-frontend"
    MOBILE_DIR="$REPO_ROOT/mobile-frontend"
    INFRA_DIR="$REPO_ROOT/infrastructure"
    CHART_DIR="$INFRA_DIR/kubernetes"
}

# ---------------------------------------------------------------------------
# Test helpers
# ---------------------------------------------------------------------------
# npm_has_script DIR NAME: true when DIR/package.json defines that npm script.
npm_has_script() {
    node -e 'const s=(require(process.argv[1]).scripts)||{};process.exit(s[process.argv[2]]?0:1)' \
        "$1/package.json" "$2" 2>/dev/null
}

# python_service_tests SERVICE: run an ML service's tests in a cached virtualenv.
python_service_tests() {
    local svc="$1" dir="$ML_DIR/$1"
    local venv="${TMPDIR:-/tmp}/paynext-venvs/$svc"
    [[ -d "$dir/tests" ]] || return 2
    if [[ ! -x "$venv/bin/python" ]]; then
        python3 -m venv "$venv" || return 1
    fi
    "$venv/bin/python" -m pip install --quiet -r "$dir/requirements.txt" pytest || return 1
    PYTHONPATH="$ML_DIR/ml-common:$dir" "$venv/bin/python" -m pytest -q "$dir/tests"
}

RESULT_NAMES=()
declare -A RESULT_STATUS=()
declare -A RESULT_SECS=()

# step NAME CMD...: run CMD, record PASS/FAIL (exit status 2 means SKIPPED) and keep going.
# With STEP_LOG_DIR set, output goes to $STEP_LOG_DIR/NAME.log instead of the terminal.
step() {
    local name="$1" status start code=0
    shift
    RESULT_NAMES+=("$name")
    log INFO "[$name] $*"
    start=$SECONDS
    # A subshell, so a step that calls die/exit fails only itself.
    if [[ -n "${STEP_LOG_DIR:-}" ]]; then
        ("$@") >"$STEP_LOG_DIR/$name.log" 2>&1 || code=$?
    else
        ("$@") || code=$?
    fi
    case "$code" in
        0) status=PASS ;;
        2) status=SKIPPED ;;
        *) status=FAIL ;;
    esac
    RESULT_STATUS[$name]=$status
    RESULT_SECS[$name]=$((SECONDS - start))
    case "$status" in
        PASS) log SUCCESS "[$name] passed in ${RESULT_SECS[$name]}s" ;;
        SKIPPED) log WARNING "[$name] skipped" ;;
        FAIL)
            log ERROR "[$name] failed in ${RESULT_SECS[$name]}s"
            if [[ -n "${STEP_LOG_DIR:-}" ]]; then
                tail -n 15 "$STEP_LOG_DIR/$name.log" >&2 || true
                log INFO "Full log: $STEP_LOG_DIR/$name.log"
            fi
            ;;
    esac
    return 0
}

# print_summary: table of results; returns 1 when any step failed.
print_summary() {
    local name failed=0
    section "Summary"
    printf '%-28s %-9s %s\n' STEP STATUS SECONDS
    for name in "${RESULT_NAMES[@]}"; do
        printf '%-28s %-9s %s\n' "$name" "${RESULT_STATUS[$name]}" "${RESULT_SECS[$name]}"
        [[ "${RESULT_STATUS[$name]}" == FAIL ]] && failed=1
    done
    return "$failed"
}
