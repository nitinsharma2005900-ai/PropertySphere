# Assessment 10: Git Collaboration & Governance

## Branching & Protection Strategy
- `main`: Protected production branch. Direct pushes blocked in team environments; requires PR approval and passing CI (`api-and-db-tests`, `python-analytics-tests`, `web-build-and-lint`).
- `develop`: Integration branch for staging verification.
- `feat/<scope>-<name>` / `fix/<scope>-<name>`: Short-lived feature and bugfix branches.

## Migration Governance
- All schema changes must be committed under `apps/api/prisma/migrations/` with an explicit SQL review.
- Destructive column/table drops require a backup verification step using `scripts/backup_db.sh` prior to deployment.

## Release Tagging
- Semantic version tags (`v1.0.0`, `v1.1.0`) trigger `.github/workflows/deploy.yml` after CI passes.
