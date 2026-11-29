# PropertySphere — Property Listings, Rental Lifecycle & Facility Management Platform

![CI](https://img.shields.io/badge/CI-GitHub%20Actions-064E3B)
![Stack](https://img.shields.io/badge/Stack-Next.js%20%7C%20Express%20%7C%20FastAPI%20%7C%20PostgreSQL-C5A059)
![License](https://img.shields.io/badge/Environment-Sandbox%20%26%20Synthetic%20Data-059669)

**PropertySphere** is a full-stack luxury real estate, rental lifecycle, and facility management SaaS platform engineered across **6 user roles** (Property Owner, Broker, Prospective Tenant, Active Tenant, Facility Manager, Administrator) and **15 mandatory engineering assessments**.

## Architecture Overview
- **Frontend (`apps/web`)**: Next.js 15 App Router, React 19, TypeScript, Tailwind CSS, TanStack Query, Framer Motion, Recharts, Leaflet + OpenStreetMap.
- **Core Business API (`apps/api`)**: Node.js, Express.js, TypeScript, Prisma ORM, Zod, JWT (access + rotating refresh tokens), PDFKit, Swagger/OpenAPI (`/api/docs`).
- **Background Worker (`apps/worker`)**: BullMQ + Redis for hourly overdue rent sweeps, notifications, and Dead Letter Queue (`failed_jobs`).
- **Analytics & Geospatial (`services/analytics`)**: Python 3, FastAPI, Pydantic, Haversine distance/radius search, occupancy, rental yield, arrears, and income-capitalization valuation.
- **Database**: PostgreSQL 16 with `btree_gist` exclusion constraints preventing overlapping active leases.

## Local Quick Start (Docker Compose)
```bash
cp .env.example .env
docker compose up --build
```
- Web UI: `http://localhost:3000`
- Express API & Swagger Docs: `http://localhost:4000/api/docs`
- FastAPI Analytics Docs: `http://localhost:8000/docs`

## Local Development (Without Docker)
1. **Install Node workspace dependencies**:
   ```bash
   npm install
   ```
2. **Generate Prisma client, migrate & seed**:
   ```bash
   cd apps/api
   npx prisma generate
   npx prisma migrate deploy
   npx prisma db seed
   ```
3. **Run services**:
   ```bash
   npm run dev:api
   npm run dev:web
   cd services/analytics && pip install -r requirements.txt && uvicorn app.main:app --reload --port 8000
   ```

## Documentation & Deliverables
- [Architecture & Concurrency Design](docs/ARCHITECTURE.md)
- [15-Assessment Completion Matrix](docs/ASSESSMENT_MATRIX.md)
- [Incident Simulation & RCA Report](docs/INCIDENT_REPORT.md)
- [Git Collaboration & Governance](docs/GIT_WORKFLOW.md)
- [Deployment, Backups & Monitoring](docs/DEPLOYMENT.md)
- [Postman Collection](docs/postman/PropertySphere.postman_collection.json)
