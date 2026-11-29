#!/usr/bin/env bash
set -euo pipefail

# PropertySphere PostgreSQL Backup Script
# Usage: DATABASE_URL=... ./scripts/backup_db.sh [output_dir]

BACKUP_DIR="${1:-./backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
BACKUP_FILE="${BACKUP_DIR}/propertysphere_${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"

if [ -z "${DATABASE_URL:-}" ]; then
  echo "ERROR: DATABASE_URL is not set." >&2
  exit 1
fi

echo "[$(date -Iseconds)] Starting backup to ${BACKUP_FILE}..."
pg_dump "${DATABASE_URL}" --no-owner --no-acl | gzip > "${BACKUP_FILE}"

SIZE=$(wc -c < "${BACKUP_FILE}")
if [ "${SIZE}" -lt 100 ]; then
  echo "ERROR: Backup file suspiciously small (${SIZE} bytes)." >&2
  exit 1
fi

echo "[$(date -Iseconds)] Backup completed successfully (${SIZE} bytes): ${BACKUP_FILE}"
