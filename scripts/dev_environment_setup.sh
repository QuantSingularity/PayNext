#!/usr/bin/env bash
# Prepare a development machine: check tools, create code/.env, install dependencies,
# and optionally start the backing services (MySQL, Redis, Kafka) in Docker.
set -euo pipefail
# shellcheck source=lib/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/common.sh"

usage() {
    cat <<EOF2
Usage: $(basename "$0") [options]

Options:
  --with-infra       Also start MySQL, Redis, Kafka and Zookeeper with Docker Compose
  --skip-install     Do not install web and mobile dependencies
  --build            Also build the Java services (mvn install, tests skipped)
  -h, --help         Show this help

Steps: check tools, copy code/.env.example to code/.env (never overwrites), generate a
JWT secret and DB password in a new .env, install npm dependencies for web-frontend and
mobile-frontend, optionally build and start infrastructure. Then run services with
scripts/paynext.sh or the whole stack with scripts/docker-build-and-compose.sh.
EOF2
}

with_infra=false
skip_install=false
do_build=false
while (($# > 0)); do
    case "$1" in
        --with-infra) with_infra=true ;;
        --skip-install) skip_install=true ;;
        --build) do_build=true ;;
        -h | --help)
            usage
            exit 0
            ;;
        *) die "Unknown option: $1" ;;
    esac
    shift
done

section "Checking tools"
missing=()
check_version() { # check_version NAME MIN_MAJOR VERSION_COMMAND...
    local name="$1" min="$2" major
    shift 2
    if ! command_exists "$name"; then
        missing+=("$name")
        return
    fi
    major="$("$@" 2>&1 | grep -oE '[0-9]+' | head -1 || true)"
    if [[ -n "$major" ]] && ((major < min)); then
        log WARNING "$name $major found; $min or newer is recommended."
    else
        log SUCCESS "$name ${major:-ok}"
    fi
}
check_version java 17 java -version
check_version mvn 3 mvn --version
check_version node 20 node --version
check_version npm 9 npm --version
check_version docker 20 docker --version
check_version python3 3 python3 --version
if ((${#missing[@]} > 0)); then
    log WARNING "Not installed: ${missing[*]} (install what you need for the parts you will use)."
fi

section "Environment file"
env_file="$CODE_DIR/.env"
if [[ -f "$env_file" ]]; then
    log INFO "$env_file already exists; leaving it alone."
else
    [[ -f "$CODE_DIR/.env.example" ]] || die "Missing $CODE_DIR/.env.example"
    cp "$CODE_DIR/.env.example" "$env_file"
    if command_exists openssl; then
        jwt="$(openssl rand -hex 32)"
        pass="$(openssl rand -hex 16)"
        sed -i.bak -e "s|^JWT_SECRET=.*|JWT_SECRET=$jwt|" -e "s|^DB_PASSWORD=.*|DB_PASSWORD=$pass|" "$env_file"
        rm -f "$env_file.bak"
        log SUCCESS "Created $env_file with a random JWT secret and database password."
    else
        log WARNING "Created $env_file from the example; set JWT_SECRET and DB_PASSWORD yourself (openssl not found)."
    fi
fi

if ! $skip_install; then
    if command_exists npm; then
        for dir in "$WEB_DIR" "$MOBILE_DIR"; do
            section "Installing ${dir#"$REPO_ROOT"/}"
            (cd "$dir" && run npm ci --legacy-peer-deps)
        done
    else
        log WARNING "npm not found; skipping web and mobile dependencies."
    fi
fi

if $do_build; then
    need_cmd mvn
    section "Building the Java services"
    run mvn_backend install -DskipTests
fi

if $with_infra; then
    need_cmd docker
    section "Starting MySQL, Redis, Kafka and Zookeeper"
    run compose -f "$CODE_DIR/docker-compose.yml" up -d mysql redis zookeeper kafka
fi

section "Next steps"
log INFO "Full stack in Docker:      scripts/docker-build-and-compose.sh all"
log INFO "Java services on the host: scripts/paynext.sh build && scripts/paynext.sh start"
log INFO "Web app:                   scripts/manage-services.sh run web-frontend"
log INFO "Mobile app:                scripts/manage-services.sh run mobile-frontend"
