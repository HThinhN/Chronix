#!/usr/bin/env bash
# Sourced by the official PostgreSQL entrypoint on first initialization only.
(
    set -euo pipefail
    case "$POSTGRES_DB:$CHRONIX_APP_USER" in
        chronix_dev:chronix_dev_app|chronix:chronix_app) ;;
        *) echo 'Unexpected Chronix database/role configuration.' >&2; exit 1 ;;
    esac
    if [[ -z "$CHRONIX_APP_PASSWORD" || "$CHRONIX_APP_PASSWORD" == "$POSTGRES_PASSWORD" ]]; then
        echo 'Use distinct non-empty admin and application passwords.' >&2
        exit 1
    fi

    # psql quotes identifiers and password literals; never concatenate raw SQL.
    psql -X --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -v ON_ERROR_STOP=1 <<'SQL'
\getenv app_user CHRONIX_APP_USER
\getenv app_password CHRONIX_APP_PASSWORD
\getenv app_db POSTGRES_DB
CREATE ROLE :"app_user" LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD :'app_password';
ALTER DATABASE :"app_db" OWNER TO :"app_user";
SQL
)
