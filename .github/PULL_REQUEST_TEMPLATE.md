## Summary
Describe the changes in this PR and link the related issue (e.g., `Closes #12`).

## Assessment / Module Scope
- [ ] Frontend (`apps/web`)
- [ ] Backend API (`apps/api`)
- [ ] Worker (`apps/worker`)
- [ ] Python Analytics/Geo (`services/analytics`)
- [ ] Database Migration (`apps/api/prisma/migrations`)
- [ ] Documentation / DevOps

## Checklist
- [ ] Input validation & server-side RBAC/ownership checks enforced
- [ ] Database migrations reviewed (no destructive drops without backup plan)
- [ ] Unit, integration, and regression tests added and passing
- [ ] No secrets, credentials, or `.env` files committed
- [ ] Swagger/OpenAPI and Postman collection updated if API routes changed
