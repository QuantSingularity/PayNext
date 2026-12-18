#!/usr/bin/env bash
# Run the tests of every component (Java services, ML services, web and mobile apps).
# Exits non-zero when any component fails.
set -euo pipefail
# shellcheck source=lib/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/common.sh"

usage() {
    cat <<EOF2
Usage: $(basename "$0") [-d project_dir] [component...]

With no component, everything is tested. Components:
  Java:     ${BACKEND_SERVICES[*]}
  ML:       ${ML_SERVICES[*]}
  Frontend: ${FRONTEND_SERVICES[*]}

Logs go to test-logs/ and reports to test-reports/ in the project directory.
EOF2
}

if [[ "${1:-}" == "--help" ]]; then
    usage
    exit 0
fi

while getopts ":d:h" opt; do
    case "$opt" in
        d) set_project_root "$OPTARG" ;;
        h)
            usage
            exit 0
            ;;
        *)
            usage >&2
            exit 1
            ;;
    esac
done
shift $((OPTIND - 1))

LOG_DIR="$REPO_ROOT/test-logs"
REPORT_DIR="$REPO_ROOT/test-reports"
mkdir -p "$LOG_DIR" "$REPORT_DIR"
export STEP_LOG_DIR="$LOG_DIR"

if (($# > 0)); then
    components=("$@")
else
    components=("${BACKEND_SERVICES[@]}" "${ML_SERVICES[@]}" "${FRONTEND_SERVICES[@]}")
fi

test_java() {
    need_cmd mvn
    local rc=0
    mvn_backend -pl "$1" -am clean verify || rc=$?
    if [[ -d "$BACKEND_DIR/$1/target/surefire-reports" ]]; then
        rm -rf "$REPORT_DIR/$1-surefire"
        cp -R "$BACKEND_DIR/$1/target/surefire-reports" "$REPORT_DIR/$1-surefire"
    fi
    return "$rc"
}

test_frontend() {
    need_cmd npm
    local dir="$WEB_DIR" script="test"
    [[ "$1" == "mobile-frontend" ]] && dir="$MOBILE_DIR"
    npm_has_script "$dir" "test:ci" && script="test:ci"
    cd "$dir"
    if [[ -f package-lock.json ]]; then
        npm ci --legacy-peer-deps || return 1
    else
        npm install --legacy-peer-deps || return 1
    fi
    local rc=0
    if [[ "$script" == "test" ]]; then CI=true npm test || rc=$?; else npm run "$script" || rc=$?; fi
    if [[ -d coverage ]]; then
        rm -rf "$REPORT_DIR/$1-coverage"
        cp -R coverage "$REPORT_DIR/$1-coverage"
    fi
    return "$rc"
}

section "Running tests for: ${components[*]}"
for comp in "${components[@]}"; do
    if is_backend_service "$comp"; then
        step "$comp" test_java "$comp"
    elif is_ml_service "$comp"; then
        step "$comp" python_service_tests "$comp"
    elif is_frontend_service "$comp"; then
        step "$comp" test_frontend "$comp"
    else
        die "Unknown component: $comp"
    fi
done

if print_summary; then
    log SUCCESS "All selected test suites passed."
else
    die "One or more test suites failed. Logs: $LOG_DIR, reports: $REPORT_DIR"
fi
