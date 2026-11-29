-- Domain constraints: safe to apply repeatedly after Prisma schema initialization.
CREATE EXTENSION IF NOT EXISTS btree_gist;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='chk_lease_date_order' AND conrelid='leases'::regclass) THEN
    ALTER TABLE leases ADD CONSTRAINT chk_lease_date_order CHECK (end_date > start_date);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='excl_no_overlapping_active_leases' AND conrelid='leases'::regclass) THEN
    ALTER TABLE leases ADD CONSTRAINT excl_no_overlapping_active_leases EXCLUDE USING gist (unit_id WITH =, daterange(start_date, end_date, '[]') WITH &&) WHERE (status IN ('ACTIVE', 'RENEWAL_PENDING'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='chk_unit_positive_rent' AND conrelid='units'::regclass) THEN
    ALTER TABLE units ADD CONSTRAINT chk_unit_positive_rent CHECK (monthly_rent_inr > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='chk_unit_non_negative_deposit' AND conrelid='units'::regclass) THEN
    ALTER TABLE units ADD CONSTRAINT chk_unit_non_negative_deposit CHECK (deposit_inr >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='chk_payment_positive_amount' AND conrelid='payments'::regclass) THEN
    ALTER TABLE payments ADD CONSTRAINT chk_payment_positive_amount CHECK (amount_inr > 0);
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_application_per_unit_applicant ON applications (unit_id, applicant_id) WHERE (status IN ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'CONTRACT_PENDING'));
CREATE TABLE IF NOT EXISTS document_blobs (storage_key text PRIMARY KEY, content bytea NOT NULL);
