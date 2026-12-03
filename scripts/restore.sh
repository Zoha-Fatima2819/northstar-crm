#!/usr/bin/env sh
# Restore a CRM PostgreSQL backup into the running production stack.
#
# Usage:
#   ./scripts/restore.sh backups/crm-20260101-023000.sql.gz
#
# WARNING: this drops and recreates the public schema in the target database.
# Stop the API first if you want to be certain no writes land mid-restore:
#   docker compose -f docker-compose.prod.yml stop api
#
# Environment overrides:
#   COMPOSE_FILE  (default: docker-compose.prod.yml)
#   ENV_FILE      (default: .env.production)

set -eu

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <backup.sql.gz>" >&2
  exit 1
fi

BACKUP_FILE="$1"

if [ ! -f "$BACKUP_FILE" ]; then
  echo "Backup file not found: $BACKUP_FILE" >&2
  exit 1
fi

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
ENV_FILE="${ENV_FILE:-.env.production}"

ENV_FLAG=""
if [ -f "$ENV_FILE" ]; then
  set -a
  # shellcheck disable=SC1090
  . "$ENV_FILE"
  set +a
  ENV_FLAG="--env-file $ENV_FILE"
fi

POSTGRES_USER="${POSTGRES_USER:-crm}"
POSTGRES_DB="${POSTGRES_DB:-crm}"

echo "Restoring $BACKUP_FILE into $POSTGRES_DB as $POSTGRES_USER"
# shellcheck disable=SC2086
docker compose -f "$COMPOSE_FILE" $ENV_FLAG exec -T db \
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 \
  -c 'drop schema public cascade; create schema public;'

gunzip -c "$BACKUP_FILE" | docker compose -f "$COMPOSE_FILE" $ENV_FLAG exec -T db \
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1

echo "Restore complete. Restart the API if you stopped it:"
echo "  docker compose -f $COMPOSE_FILE start api"
