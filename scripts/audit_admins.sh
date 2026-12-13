#!/usr/bin/env bash
#
# List every account with more than customer access, and optionally demote the
# ones you do not recognise. Registration used to accept a role from the request,
# so accounts may exist that nobody granted.
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage: audit_admins.sh [options]

Options:
  --engine postgres|mysql  Database type (default: postgres)
  --database NAME          User database (default: user_service_db, or user_db for mysql)
  --docker CONTAINER       Run the database client inside this container
  --keep NAME[,NAME...]    Usernames that should stay administrators
  --demote-others          Set every other elevated account to ROLE_USER
  --demote-all             Demote every elevated account (nobody is kept)
  -h, --help               Show this help

Connection settings come from the usual client variables: PGHOST, PGPORT, PGUSER
and PGPASSWORD for postgres; MYSQL_HOST, MYSQL_USER and MYSQL_PWD for mysql.

Without --demote-others or --demote-all nothing is changed.

Exit status: 0 nothing unexpected, 2 unexpected accounts remain, 1 error.
USAGE
}

fail() {
  echo "Error: $*" >&2
  exit 1
}

engine=postgres
database=""
container=""
keep=""
mode=list

while [ $# -gt 0 ]; do
  case "$1" in
    --engine | --database | --docker | --keep)
      [ $# -ge 2 ] || fail "$1 needs a value"
      case "$1" in
        --engine) engine="$2" ;;
        --database) database="$2" ;;
        --docker) container="$2" ;;
        --keep) keep="$2" ;;
      esac
      shift 2
      ;;
    --demote-others)
      mode=others
      shift
      ;;
    --demote-all)
      mode=all
      shift
      ;;
    -h | --help)
      usage
      exit 0
      ;;
    *) fail "unknown option $1 (see --help)" ;;
  esac
done

case "$engine" in
  postgres) database="${database:-user_service_db}" ;;
  mysql) database="${database:-user_db}" ;;
  *) fail "--engine must be postgres or mysql" ;;
esac

if [ "$mode" = others ] && [ -z "$keep" ]; then
  fail "--demote-others needs --keep; use --demote-all to keep nobody"
fi
if [ "$mode" = all ] && [ -n "$keep" ]; then
  fail "--demote-all cannot be combined with --keep"
fi

# The names go into SQL, so only characters that need no quoting are accepted.
keep_sql="''"
if [ -n "$keep" ]; then
  [[ "$keep" =~ ^[A-Za-z0-9._@+-]+(,[A-Za-z0-9._@+-]+)*$ ]] ||
    fail "--keep takes a comma separated list of usernames without spaces or quotes"
  keep_sql="'${keep//,/\',\'}'"
fi

run_sql() {
  local client=()
  if [ "$engine" = postgres ]; then
    client=(psql -X -q -t -A -F ' | ' -v ON_ERROR_STOP=1 -d "$database")
    if [ -n "$container" ]; then
      client=(docker exec -i -e PGPASSWORD -e "PGUSER=${PGUSER:-paynext}" "$container" "${client[@]}")
    fi
  else
    client=(mysql --batch --skip-column-names "$database")
    if [ -n "$container" ]; then
      client=(docker exec -i -e MYSQL_PWD "$container" mysql -u "${MYSQL_USER:-root}" --batch --skip-column-names "$database")
    elif [ -n "${MYSQL_USER:-}" ]; then
      client=(mysql -u "$MYSQL_USER" --batch --skip-column-names "$database")
    fi
  fi
  printf '%s\n' "$1" | "${client[@]}"
}

unexpected="role <> 'ROLE_USER' AND username NOT IN ($keep_sql)"

echo "Accounts with elevated roles (id, username, email, role):"
run_sql "SELECT id, username, email, role FROM users WHERE role <> 'ROLE_USER' ORDER BY id;"

if [ "$mode" != list ]; then
  run_sql "UPDATE users SET role = 'ROLE_USER' WHERE $unexpected;"
  echo "Demoted every elevated account that was not listed in --keep."
  echo "Tokens already issued still carry the old role: change JWT_SECRET and restart"
  echo "the gateway, user-service and payment-service to end those sessions."
fi

remaining=$(run_sql "SELECT COUNT(*) FROM users WHERE $unexpected;" | tr -d '[:space:]')
if [ "$remaining" != 0 ]; then
  echo "$remaining elevated account(s) not named in --keep."
  exit 2
fi
echo "No unexpected elevated accounts."
