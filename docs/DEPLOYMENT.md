# Assessment 14: Cloud Deployment, HTTPS, Backups & Monitoring

## Environment Separation
- **Local**: Docker Compose (`postgres`, `redis`, `minio`, `api`, `worker`, `analytics`, `web`) with `.env` copied from `.env.example`.
- **Staging / Production**:
  - Frontend (`apps/web`): Vercel (HTTPS automatic, `NEXT_PUBLIC_API_URL` & `NEXT_PUBLIC_ANALYTICS_URL`).
  - Core API (`apps/api`) & Worker (`apps/worker`): Managed Node host / Render / Railway / Cloud VM behind TLS reverse proxy.
  - Analytics (`services/analytics`): Python FastAPI container / managed web service.
  - Database: Neon PostgreSQL (private TLS connection string, `btree_gist` enabled).
  - Cache/Queue: Upstash Redis (TLS `rediss://`).
  - Object Storage: S3 / Cloudflare R2 / MinIO with private bucket & HMAC expiring signed URLs.

## Backups & Restore Validation
- Automated backup script: `scripts/backup_db.sh` (`pg_dump | gzip`).
- Restore & row-count verification script: `scripts/restore_db.sh`.

## Monitoring & Health Checks
- `GET /health` (liveness) and `GET /ready` (PostgreSQL connectivity) on `apps/api`.
- `GET /health` on `services/analytics`.
- Structured JSON logs with `X-Request-Id` correlation and automatic secret redaction.
