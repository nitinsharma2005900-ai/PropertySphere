#!/usr/bin/env bash
set -euo pipefail

# PropertySphere PostgreSQL Restore & Validation Script
# Usage: DATABASE_URL=... ./scripts/restore_db.sh <backup_file.sql.gz>

BACKUP_FILE="${1:-}"
if [ -z "${BACKUP_FILE}" ] || [ ! -f "${BACKUP_FILE}" ]; then
  echo "Usage: DATABASE_URL=... $0 <backup_file.sql.gz>" >&2
  exit 1
fi

if [ -z "${DATABASE_URL:-}" ]; then
  echo "ERROR: DATABASE_URL is not set." >&2
  exit 1
fi

echo "[$(date -Iseconds)] Restoring from ${BACKUP_FILE}..."
gunzip -c "${BACKUP_FILE}" | psql "${DATABASE_URL}" -v ON_ERROR_STOP=1

echo "[$(date -Iseconds)] Validating restored row counts..."
psql "${DATABASE_URL}" -c "SELECT 'users' AS tbl, count(*) FROM users UNION ALL SELECT 'properties', count(*) FROM properties UNION ALL SELECT 'units', count(*) FROM units UNION ALL SELECT 'leases', count(*) FROM leases;"
echo "[$(date -Iseconds)] Restore & validation completed."
