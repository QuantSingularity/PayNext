#!/usr/bin/env bash
# Manage the PayNext MySQL databases: create, migrate, seed, back up, restore, reset.
#
# Defaults match code/docker-compose.yml. Settings come from the environment, then
# from KEY=VALUE lines in code/.env (or the file named by ENV_FILE), then these defaults:
#   DB_PASSWORD           password of both root and the paynext user   (changeme)
#   MYSQL_HOST/MYSQL_PORT where MySQL listens                           (127.0.0.1 / 3306)
#   MYSQL_USER            application user                              (paynext)
#   MYSQL_ROOT_PASSWORD   root password, used by init and reset         (= DB_PASSWORD)
#   DB_NAMES              databases to manage                           (user_db payment_db fraud_db notification_db)
# Passwords are passed through MYSQL_PWD, never on a command line.
set -euo pipefail
# shellcheck source=lib/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/common.sh"

usage() {
    cat <<EOF2
Usage: $(basename "$0") [options] <command> [argument]

Commands:
  init                 Create the databases and grant the application user access
  migrate <dir>        Apply every *.sql file in <dir>, in name order (needs --database)
  seed <file>          Load an SQL file (needs --database)
  backup [dir]         Dump each database to <dir>/<db>_<time>.sql.gz (default: ./backups/mysql)
  restore <file>       Restore a .sql or .sql.gz dump (needs --database)
  reset                Drop and recreate the databases, after confirmation
  shell                Open an interactive mysql session

The older mysql-init, mysql-backup, ... names still work.

Options:
  --database NAME      Use only this database
  --docker CONTAINER   Run the MySQL client inside a container, for example paynext-mysql
  --yes                Do not ask before 'reset'
  -h, --help           Show this help

The services create their own tables when they start, so 'migrate' and 'seed'
need SQL files you provide.
EOF2
}

# Read KEY=VALUE lines without executing them; the environment wins over the file.
load_env_file() {
    local file="${ENV_FILE:-$CODE_DIR/.env}" line key value
    [[ -f "$file" ]] || return 0
    while IFS= read -r line || [[ -n "$line" ]]; do
        [[ "$line" =~ ^[[:space:]]*([A-Za-z_][A-Za-z0-9_]*)=(.*)$ ]] || continue
        key="${BASH_REMATCH[1]}"
        value="${BASH_REMATCH[2]}"
        value="${value%\"}"
        value="${value#\"}"
        if [[ -z "${!key+x}" ]]; then
            export "$key=$value"
        fi
    done <"$file"
}

database=""
container=""
assume_yes=false
args=()
while (($# > 0)); do
    case "$1" in
        --database)
            [[ $# -ge 2 ]] || die "--database needs a name."
            database="$2"
            shift 2
            ;;
        --docker)
            [[ $# -ge 2 ]] || die "--docker needs a container name."
            container="$2"
            shift 2
            ;;
        --yes)
            assume_yes=true
            shift
            ;;
        -h | --help)
            usage
            exit 0
            ;;
        *)
            args+=("$1")
            shift
            ;;
    esac
done
((${#args[@]} >= 1)) || {
    usage >&2
    exit 1
}
command="${args[0]}"
argument="${args[1]:-}"

load_env_file
MYSQL_HOST="${MYSQL_HOST:-127.0.0.1}" # an IP, so the client uses TCP and not a local socket
MYSQL_PORT="${MYSQL_PORT:-3306}"
MYSQL_USER="${MYSQL_USER:-paynext}"
DB_PASSWORD="${DB_PASSWORD:-changeme}"
MYSQL_PASSWORD="${MYSQL_PASSWORD:-$DB_PASSWORD}"
MYSQL_ROOT_PASSWORD="${MYSQL_ROOT_PASSWORD:-$DB_PASSWORD}"
read -r -a all_databases <<<"${DB_NAMES:-user_db payment_db fraud_db notification_db}"

if [[ -n "$database" ]]; then
    databases=("$database")
else
    databases=("${all_databases[@]}")
fi

# mysql_as USER PASSWORD CMD [ARGS...]: run a MySQL client program as that user.
mysql_as() {
    local user="$1" password="$2" prog="$3"
    shift 3
    if [[ -n "$container" ]]; then
        docker exec -i -e MYSQL_PWD="$password" "$container" "$prog" -u "$user" "$@"
    else
        MYSQL_PWD="$password" "$prog" -h "$MYSQL_HOST" -P "$MYSQL_PORT" -u "$user" "$@"
    fi
}
as_root() { mysql_as root "$MYSQL_ROOT_PASSWORD" mysql "$@"; }
as_app() { mysql_as "$MYSQL_USER" "$MYSQL_PASSWORD" "$@"; }

# SQL identifiers cannot be quoted by the client, so only simple names are accepted.
check_name() {
    [[ "$1" =~ ^[A-Za-z0-9_]+$ ]] || die "Invalid database name: $1"
}

require_one_database() {
    [[ -n "$database" ]] || die "'$command' needs --database NAME (one of: ${all_databases[*]})."
    check_name "$database"
}

preflight() {
    if [[ -n "$container" ]]; then
        need_cmd docker
    else
        need_cmd mysql
        port_open "$MYSQL_PORT" 2>/dev/null || [[ "$MYSQL_HOST" != "127.0.0.1" ]] ||
            die "Nothing is listening on port $MYSQL_PORT. Start MySQL first (docker compose up -d mysql) or use --docker paynext-mysql."
    fi
}

cmd_init() {
    local db
    for db in "${databases[@]}"; do
        check_name "$db"
        run as_root -e "CREATE DATABASE IF NOT EXISTS \`$db\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
        as_root -e "GRANT ALL PRIVILEGES ON \`$db\`.* TO '$MYSQL_USER'@'%';" ||
            die "Could not grant access on $db: does the user '$MYSQL_USER' exist?"
    done
    as_root -e "FLUSH PRIVILEGES;"
    log SUCCESS "Initialised: ${databases[*]}"
}

cmd_migrate() {
    require_one_database
    local dir="$argument" file count=0
    [[ -n "$dir" && -d "$dir" ]] || die "Give the folder with the .sql files: $(basename "$0") migrate <dir> --database $database"
    while IFS= read -r -d '' file; do
        log INFO "Applying $(basename "$file")"
        as_app mysql "$database" <"$file" || die "Migration failed: $file"
        count=$((count + 1))
    done < <(find "$dir" -maxdepth 1 -name '*.sql' -type f -print0 | sort -z)
    ((count > 0)) || log WARNING "No .sql files found in $dir"
    log SUCCESS "$count migration(s) applied to $database."
}

cmd_seed() {
    require_one_database
    [[ -n "$argument" && -f "$argument" ]] || die "Give the SQL file to load: $(basename "$0") seed <file> --database $database"
    as_app mysql "$database" <"$argument" || die "Seeding failed."
    log SUCCESS "Loaded $argument into $database."
}

cmd_backup() {
    local dir="${argument:-./backups/mysql}" stamp db out
    stamp="$(date +%Y%m%d_%H%M%S)"
    mkdir -p "$dir"
    command_exists gzip || die "gzip is required."
    for db in "${databases[@]}"; do
        check_name "$db"
        out="$dir/${db}_${stamp}.sql.gz"
        log INFO "Backing up $db to $out"
        if ! as_app mysqldump --single-transaction --routines "$db" | gzip >"$out"; then
            rm -f "$out"
            die "Backup of $db failed."
        fi
    done
    log SUCCESS "Backups written to $dir"
}

cmd_restore() {
    require_one_database
    [[ -n "$argument" && -f "$argument" ]] || die "Backup file not found: ${argument:-<none>}"
    log INFO "Restoring $argument into $database"
    if [[ "$argument" == *.gz ]]; then
        gzip -dc "$argument" | as_app mysql "$database" || die "Restore failed."
    else
        as_app mysql "$database" <"$argument" || die "Restore failed."
    fi
    log SUCCESS "Restored $database."
}

cmd_reset() {
    local db reply
    log WARNING "This DELETES all data in: ${databases[*]}"
    if ! $assume_yes; then
        read -r -p "Type 'yes' to continue: " reply
        [[ "$reply" == "yes" ]] || {
            log INFO "Cancelled."
            return 0
        }
    fi
    for db in "${databases[@]}"; do
        check_name "$db"
        run as_root -e "DROP DATABASE IF EXISTS \`$db\`;"
    done
    cmd_init
}

cmd_shell() {
    require_one_database
    if [[ -n "$container" ]]; then
        docker exec -it -e MYSQL_PWD="$MYSQL_PASSWORD" "$container" mysql -u "$MYSQL_USER" "$database"
    else
        MYSQL_PWD="$MYSQL_PASSWORD" mysql -h "$MYSQL_HOST" -P "$MYSQL_PORT" -u "$MYSQL_USER" "$database"
    fi
}

case "$command" in
    init | mysql-init) preflight && cmd_init ;;
    migrate | mysql-migrate) preflight && cmd_migrate ;;
    seed | mysql-seed) preflight && cmd_seed ;;
    backup | mysql-backup) preflight && cmd_backup ;;
    restore | mysql-restore) preflight && cmd_restore ;;
    reset | mysql-reset) preflight && cmd_reset ;;
    shell) preflight && cmd_shell ;;
    init-all | seed-all | backup-all | reset-all)
        die "'$command' is no longer needed: init, backup and reset already cover every PayNext database."
        ;;
    mongodb-*)
        die "MongoDB is not used by PayNext, so these commands were removed."
        ;;
    *)
        log ERROR "Unknown command: $command"
        usage >&2
        exit 1
        ;;
esac
