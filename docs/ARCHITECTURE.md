# PropertySphere Architecture & Design Decisions

## 1. System Architecture
PropertySphere follows a clean modular multi-service architecture:
- **Frontend (`apps/web`)**: Next.js App Router, React 19, TypeScript, Tailwind CSS, TanStack Query, Framer Motion, Recharts, Leaflet + OpenStreetMap.
- **Primary Business API (`apps/api`)**: Node.js, Express.js, TypeScript, Prisma ORM, Zod validation, JWT access + rotating refresh tokens, PDFKit, Swagger/OpenAPI.
- **Background Worker (`apps/worker`)**: BullMQ + Redis for hourly overdue rent sweeps, late-fee application, notification dispatch, and Dead Letter Queue (`failed_jobs`) persistence.
- **Analytics & Geospatial Service (`services/analytics`)**: Python 3, FastAPI, Pydantic, Haversine distance & radius search, area analytics, occupancy, gross/net rental yield, arrears ratio, and income-capitalization valuation.
- **System of Record**: PostgreSQL 16 with `btree_gist` exclusion constraints and partial unique indexes.

## 2. Service Boundaries & Data Ownership
- **PostgreSQL (via Express + Prisma)** is the single authoritative system of record for users, properties, units, listings, inquiries, site visits, applications, leases, rent schedules, deposits, payments, maintenance requests, documents, notifications, and audit logs.
- **FastAPI (`services/analytics`)** is stateless and does not duplicate authoritative business tables; it receives structured portfolio/property payloads from Express or the client and returns computed metrics and geospatial rankings.
- **Redis + BullMQ** handles ephemeral job queues and retries; failed jobs are persisted back into PostgreSQL `failed_jobs` for controlled operator recovery.

## 3. Concurrency & Integrity Guarantees
1. **No Overlapping Active Leases**: Enforced both in application code (`Prisma.TransactionIsolationLevel.Serializable` transaction checking `status IN ('ACTIVE', 'RENEWAL_PENDING')` and date overlap) AND at the database level via `EXCLUDE USING gist (unit_id WITH =, daterange(start_date, end_date, '[]') WITH &&) WHERE (status IN ('ACTIVE', 'RENEWAL_PENDING'))`.
2. **Contract & Approval Gate**: A lease cannot transition to `ACTIVE` unless `esignStatus === 'SIGNED'` and its linked application is `APPROVED` or `CONTRACT_PENDING`.
3. **Duplicate Application Prevention**: Enforced via API check + PostgreSQL partial unique index `uniq_active_application_per_unit_applicant`.
4. **Idempotent Payments**: Every payment initiation requires a unique `idempotencyKey` (`@unique` in PostgreSQL). Replays return the existing payment without double-charging.
