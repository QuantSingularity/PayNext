#!/usr/bin/env bash
# Check (default) or fix code style across the project. Nothing is rewritten unless
# you pass --fix, and --fix never reformats YAML structure or removes comments.
set -euo pipefail
# shellcheck source=lib/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/common.sh"

usage() {
    cat <<EOF2
Usage: $(basename "$0") [--fix] [--only java|yaml|js|shell|prettier ...]

Checks, in order:
  java      Spotless (Maven)                       --fix runs spotless:apply
  yaml      yamllint on Compose, Helm values, Ansible and workflows
            --fix converts CRLF line endings to LF
  js        ESLint in web-frontend and mobile-frontend   --fix runs eslint --fix
  shell     shellcheck on scripts/*.sh             (no automatic fix)
  prettier  Prettier, the same check CI runs        --fix runs prettier --write

Tools that are not installed are reported and skipped. Exit status is non-zero
when any check that ran fails.
EOF2
}

fix=false
only=()
while (($# > 0)); do
    case "$1" in
        --fix) fix=true ;;
        --only)
            shift
            while (($# > 0)) && [[ "$1" != --* ]]; do
                only+=("$1")
                shift
            done
            continue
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
    shift
done
for o in "${only[@]+"${only[@]}"}"; do
    in_list "$o" java yaml js shell prettier || die "Unknown check: $o"
done
wanted() { ((${#only[@]} == 0)) || in_list "$1" "${only[@]}"; }

# check_tool NAME: exit status 2 (skipped) if the tool is missing.
check_tool() {
    command_exists "$1" || {
        log WARNING "$1 is not installed."
        return 2
    }
}

lint_java() {
    check_tool mvn || return 2
    local version goal=check
    version="$(sed -n 's:.*<version.spotless-plugin>\(.*\)</version.spotless-plugin>.*:\1:p' "$BACKEND_DIR/pom.xml" | head -1)"
    [[ -n "$version" ]] || {
        log WARNING "No Spotless version in backend/pom.xml."
        return 2
    }
    $fix && goal=apply
    mvn_backend "com.diffplug.spotless:spotless-maven-plugin:$version:$goal"
}

yaml_files() {
    local f
    for f in \
        "$CODE_DIR/docker-compose.yml" \
        "$INFRA_DIR/docker/"*.yml \
        "$CHART_DIR/Chart.yaml" "$CHART_DIR/values.yaml" \
        "$REPO_ROOT/.github/workflows/"*.yml; do
        [[ -f "$f" ]] && printf '%s\n' "$f"
    done
    find "$INFRA_DIR/ansible" -type f \( -name '*.yml' -o -name '*.yaml' \) 2>/dev/null
}

lint_yaml() {
    local files=() f
    while IFS= read -r f; do files+=("$f"); done < <(yaml_files)
    if $fix; then
        for f in "${files[@]}"; do
            if grep -q $'\r' "$f"; then
                log INFO "Converting line endings: ${f#"$REPO_ROOT"/}"
                perl -pi -e 's/\r$//' "$f"
            fi
        done
    fi
    check_tool yamllint || return 2
    yamllint -d '{extends: relaxed, rules: {line-length: disable}}' "${files[@]}"
}

lint_js() {
    check_tool npx || return 2
    local dir rc=0 cmd
    for dir in "$WEB_DIR" "$MOBILE_DIR"; do
        [[ -d "$dir/node_modules" ]] || {
            log WARNING "Run npm ci in ${dir#"$REPO_ROOT"/} first; skipping it."
            continue
        }
        cmd=(npx eslint .)
        $fix && cmd+=(--fix)
        (cd "$dir" && "${cmd[@]}") || rc=1
    done
    return "$rc"
}

lint_shell() {
    check_tool shellcheck || return 2
    (cd "$SCRIPTS_DIR" && shellcheck -x ./*.sh lib/*.sh)
}

lint_prettier() {
    check_tool npx || return 2
    local mode=--check
    $fix && mode=--write
    (cd "$REPO_ROOT" && npx --yes prettier@3 "$mode" "**/*.{js,jsx,ts,tsx,json,html,css,md,yml,yaml}")
}

for check in java yaml js shell prettier; do
    wanted "$check" && step "$check" "lint_$check"
done
print_summary || die "Some checks failed."
log SUCCESS "All checks that ran passed."
