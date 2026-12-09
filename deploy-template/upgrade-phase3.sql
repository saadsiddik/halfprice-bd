-- HalfPrice BD: upgrade an existing Phase 2 database to Phase 3 (listings + moderation).
-- Run this ONCE in phpPgAdmin (cPanel → PostgreSQL / phpPgAdmin → SQL) if you already
-- installed Phase 2. Upgrading from Phase 1? Run upgrade-phase2.sql first, then this.
-- Fresh installs don't need it: 01-schema.sql already includes it.
BEGIN;
ALTER TABLE "Listing"
  ADD COLUMN IF NOT EXISTS "approvedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "deliveryOptions" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "moderatorNote" TEXT,
  ADD COLUMN IF NOT EXISTS "proofKey" TEXT,
  ADD COLUMN IF NOT EXISTS "submittedAt" TIMESTAMP(3);
ALTER TABLE "ModerationAction"
  ADD COLUMN IF NOT EXISTS "newOriginalPrice" INTEGER,
  ADD COLUMN IF NOT EXISTS "oldOriginalPrice" INTEGER;
CREATE INDEX IF NOT EXISTS "Listing_status_submittedAt_idx" ON "Listing"("status", "submittedAt");
COMMIT;
