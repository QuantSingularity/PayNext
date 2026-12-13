#!/bin/sh
# Create any of the named databases that do not exist yet. PostgreSQL only runs
# init-db.sql on an empty volume, so this covers databases added later.
#
# Usage: ensure-databases.sh DATABASE...
# Connection settings come from PGHOST, PGPORT, PGUSER and PGPASSWORD.
set -eu

[ $# -gt 0 ] || {
  echo "Usage: ensure-databases.sh DATABASE..." >&2
  exit 1
}

for db in "$@"; do
  case "$db" in
    *[!a-z0-9_]*)
      echo "Invalid database name: $db" >&2
      exit 1
      ;;
  esac
  found=$(psql -d "${PGMAINTENANCE_DB:-postgres}" -tAc "SELECT 1 FROM pg_database WHERE datname = '$db'")
  if [ "$found" = 1 ]; then
    echo "$db already exists"
  else
    createdb --maintenance-db="${PGMAINTENANCE_DB:-postgres}" "$db"
    echo "$db created"
  fi
done
