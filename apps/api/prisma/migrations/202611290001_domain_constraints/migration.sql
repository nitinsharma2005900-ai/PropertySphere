-- PropertySphere Domain-Specific Concurrency & Integrity Constraints
-- Migration: 202611290001_domain_constraints
-- Purpose:
--   1. Enable btree_gist for exclusion constraints on (unit_id, daterange)
--   2. Prevent overlapping ACTIVE or RENEWAL_PENDING leases on the same unit
--   3. Prevent duplicate active applications from the same applicant on the same unit

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE leases
  ADD CONSTRAINT chk_lease_date_order CHECK (end_date > start_date);

ALTER TABLE leases
  ADD CONSTRAINT excl_no_overlapping_active_leases
  EXCLUDE USING gist (
    unit_id WITH =,
    daterange(start_date, end_date, '[]') WITH &&
  )
  WHERE (status IN ('ACTIVE', 'RENEWAL_PENDING'));

CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_application_per_unit_applicant
  ON applications (unit_id, applicant_id)
  WHERE (status IN ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'CONTRACT_PENDING'));

ALTER TABLE units
  ADD CONSTRAINT chk_unit_positive_rent CHECK (monthly_rent_inr > 0),
  ADD CONSTRAINT chk_unit_non_negative_deposit CHECK (deposit_inr >= 0);

ALTER TABLE payments
  ADD CONSTRAINT chk_payment_positive_amount CHECK (amount_inr > 0);
