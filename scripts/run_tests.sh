#!/usr/bin/env bash
# Run selected tests by type and component. Exits non-zero when anything fails.
set -euo pipefail
# shellcheck source=lib/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/common.sh"

usage() {
    cat <<EOF2
Usage: $(basename "$0") [options]

Options:
  --type TYPE       unit, integration, e2e or all (default: all)
  --component COMP  backend, ml, web-frontend, mobile-frontend, e2e or all (default: all)
  --service SVC     One Java service (only with --component backend)
  --report          Write test-reports/index.html linking the collected reports
  -h, --help        Show this help

Java: unit = *Test classes, integration = *IT classes.
ML: unit only (pytest).  Web and mobile: unit only.
e2e: runs npm test in e2e-tests/ when that folder exists.

Examples:
  $(basename "$0") --component backend --service user-service --type unit
  $(basename "$0") --component mobile-frontend
EOF2
}

test_type="all"
component="all"
service=""
report=false
while (($# > 0)); do
    case "$1" in
        --type | --component | --service)
            [[ $# -ge 2 ]] || die "$1 needs a value."
            case "$1" in
                --type) test_type="$2" ;;
                --component) component="$2" ;;
                --service) service="$2" ;;
            esac
            shift 2
            ;;
        --report)
            report=true
            shift
            ;;
        -h | --help)
            usage
            exit 0
            ;;
        *)
            log ERROR "Unknown option: $1"
            usage >&2
            exit 1
            ;;
    esac
done

in_list "$test_type" unit integration e2e all || die "Invalid --type: $test_type"
in_list "$component" backend ml web-frontend mobile-frontend e2e all || die "Invalid --component: $component"
if [[ -n "$service" ]]; then
    [[ "$component" == "backend" ]] || die "--service only works with --component backend."
    is_backend_service "$service" || die "Unknown service: $service"
fi

REPORTS_DIR="$REPO_ROOT/test-reports"
mkdir -p "$REPORTS_DIR"

wants() { [[ "$component" == "all" || "$component" == "$1" ]]; }
wants_type() { [[ "$test_type" == "all" || "$test_type" == "$1" ]]; }

java_tests() { # java_tests SERVICE unit|integration
    need_cmd mvn
    local svc="$1" kind="$2" filter='*Test' rc=0
    [[ "$kind" == "integration" ]] && filter='*IT'
    local goal=test
    [[ "$kind" == "integration" ]] && goal=verify
    mvn_backend -pl "$svc" -am "$goal" -Dtest="$filter" -DfailIfNoTests=false \
        -Dsurefire.failIfNoSpecifiedTests=false || rc=$?
    if [[ -d "$BACKEND_DIR/$svc/target/surefire-reports" ]]; then
        mkdir -p "$REPORTS_DIR/backend/$svc"
        cp -R "$BACKEND_DIR/$svc/target/surefire-reports/." "$REPORTS_DIR/backend/$svc/"
    fi
    return "$rc"
}

npm_tests() { # npm_tests DIR NAME SCRIPT
    need_cmd npm
    local dir="$1" name="$2" script="$3"
    npm_has_script "$dir" "$script" || return 2 # no such script: skipped
    cd "$dir"
    [[ -d node_modules ]] || npm ci --legacy-peer-deps || return 1
    local rc=0
    CI=true npm run "$script" || rc=$?
    if [[ -d coverage ]]; then
        mkdir -p "$REPORTS_DIR/$name"
        cp -R coverage/. "$REPORTS_DIR/$name/"
    fi
    return "$rc"
}

e2e_tests() {
    [[ -d "$REPO_ROOT/e2e-tests" ]] || return 2
    cd "$REPO_ROOT/e2e-tests"
    npm test
}

write_report() {
    local out="$REPORTS_DIR/index.html" f
    {
        echo "<!doctype html><meta charset=\"utf-8\"><title>PayNext test reports</title>"
        echo "<h1>PayNext test reports</h1><p>Generated $(date)</p><ul>"
        while IFS= read -r f; do
            printf '<li><a href="%s">%s</a></li>\n' "${f#"$REPORTS_DIR"/}" "${f#"$REPORTS_DIR"/}"
        done < <(find "$REPORTS_DIR" -type f \( -name '*.html' -o -name '*.txt' -o -name '*.xml' \) ! -name index.html | sort)
        echo "</ul>"
    } >"$out"
    log INFO "Report index: $out"
}

if wants backend; then
    if [[ -n "$service" ]]; then
        svcs=("$service")
    else
        svcs=("${BACKEND_SERVICES[@]}")
    fi
    for kind in unit integration; do
        wants_type "$kind" || continue
        for s in "${svcs[@]}"; do step "$s-$kind" java_tests "$s" "$kind"; done
    done
fi
if wants ml && wants_type unit; then
    need_cmd python3
    for s in "${ML_SERVICES[@]}"; do step "$s-unit" python_service_tests "$s"; done
fi
if wants web-frontend && wants_type unit; then step web-frontend-unit npm_tests "$WEB_DIR" web-frontend test; fi
if wants web-frontend && wants_type e2e; then step web-frontend-e2e npm_tests "$WEB_DIR" web-frontend test:e2e; fi
if wants mobile-frontend && wants_type unit; then step mobile-frontend-unit npm_tests "$MOBILE_DIR" mobile-frontend test:ci; fi
if wants e2e && wants_type e2e; then step e2e e2e_tests; fi

$report && write_report

if print_summary; then
    log SUCCESS "All selected tests passed. Reports: $REPORTS_DIR"
else
    die "Some tests failed."
fi
