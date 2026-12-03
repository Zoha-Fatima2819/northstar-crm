#!/usr/bin/env sh
# Back up the CRM PostgreSQL database from the running production stack.
#
# Usage:
#   ./scripts/backup.sh [output-directory]
#
# Environment overrides:
#   COMPOSE_FILE  (default: docker-compose.prod.yml)
#   ENV_FILE      (default: .env.production)
#
# Suggested cron entry (daily at 02:30):
#   30 2 * * * cd /srv/northstar-crm && ./scripts/backup.sh >> backups/backup.log 2>&1

set -eu

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
ENV_FILE="${ENV_FILE:-.env.production}"
BACKUP_DIR="${1:-backups}"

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

mkdir -p "$BACKUP_DIR"

STAMP="$(date +%Y%m%d-%H%M%S)"
FILE="$BACKUP_DIR/crm-$STAMP.sql.gz"

echo "Backing up $POSTGRES_DB as $POSTGRES_USER -> $FILE"
# shellcheck disable=SC2086
docker compose -f "$COMPOSE_FILE" $ENV_FLAG exec -T db \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --no-privileges \
  | gzip > "$FILE"

echo "Backup complete: $FILE"

# Keep two weeks of backups by default.
find "$BACKUP_DIR" -name 'crm-*.sql.gz' -type f -mtime +14 -delete
