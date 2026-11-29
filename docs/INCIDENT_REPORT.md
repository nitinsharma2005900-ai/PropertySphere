# Assessment 15: Incident Simulation, Root-Cause Analysis & Regression Prevention

This document records the 5 production-style incidents simulated and resolved in PropertySphere:

## Incident 1: Incorrect Unit Availability After Concurrent Lease Activation
- **Symptom**: Two concurrent lease activation requests for the same unit both succeeded in an earlier non-transactional flow, leaving `unit.status` inconsistent and creating overlapping active leases.
- **Root Cause**: Check-then-act race condition outside a serializable transaction and absence of a DB-level exclusion constraint.
- **Fix**: Wrapped `/api/v1/leases/:id/activate` in `Prisma.TransactionIsolationLevel.Serializable` and added PostgreSQL `btree_gist` exclusion constraint `excl_no_overlapping_active_leases`.
- **Regression Prevention**: Covered by `apps/api/tests/workflow.test.ts` and `migration.sql` constraint.

## Incident 2: Duplicate Rental Applications by Same Prospect
- **Symptom**: Double-clicking "Submit Application" created two `SUBMITTED` rows for the same `(unitId, applicantId)`.
- **Root Cause**: Missing uniqueness guard on active applications.
- **Fix**: Added server-side duplicate check returning `409 DUPLICATE_APPLICATION` and partial unique index `uniq_active_application_per_unit_applicant`.

## Incident 3: Rent Payment Mismatch / Double Charge
- **Symptom**: Retrying a timed-out payment request risked double-settling a rent schedule or accepting an amount exceeding the remaining due balance.
- **Root Cause**: Missing `idempotencyKey` enforcement and missing upper-bound balance validation.
- **Fix**: Enforced unique `idempotencyKey` on `payments` and validated `amountInr <= (amountInr + lateFeeInr - paidAmountInr)` inside `/api/v1/finance/payments/initiate`.

## Incident 4: Private Document Exposure via Guessable URL
- **Symptom**: Unauthenticated or cross-tenant requests could attempt to download private lease agreements or KYC files.
- **Root Cause**: Direct static file serving without authorization or expiry.
- **Fix**: Moved uploads outside public static paths; `/api/v1/documents/:id/signed-url` verifies ownership/lease membership and issues a 5-minute HMAC-SHA256 signed token verified via `crypto.timingSafeEqual`.

## Incident 5: Premature Lease Activation Before E-Signature Completion
- **Symptom**: Attempting to activate a `DRAFT` or unsigned `PENDING_SIGNATURE` lease bypassed contract completion.
- **Root Cause**: Missing state machine and `esignStatus === 'SIGNED'` guard.
- **Fix**: Enforced `canTransitionLease` state machine and explicit `lease.esignStatus !== 'SIGNED'` rejection (`400 CONTRACT_INCOMPLETE`).
