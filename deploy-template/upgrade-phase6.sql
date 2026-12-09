-- HalfPrice BD: upgrade an existing Phase 5 database to Phase 6 (admin, reports, payouts, CMS, security).
-- Run this ONCE in phpPgAdmin (cPanel → PostgreSQL / phpPgAdmin → SQL) if you already
-- installed Phase 5. Coming from an older phase? Run the earlier upgrade files first, in order.
-- Fresh installs don't need it: 01-schema.sql already includes it. Safe to run twice.

ALTER TABLE "Banner" ADD COLUMN IF NOT EXISTS "titleBn" TEXT;

ALTER TABLE "Payout" ADD COLUMN IF NOT EXISTS "handledById" TEXT;
ALTER TABLE "Payout" ADD COLUMN IF NOT EXISTS "note" TEXT;
ALTER TABLE "Payout" ADD COLUMN IF NOT EXISTS "reference" TEXT;

ALTER TABLE "Report" ADD COLUMN IF NOT EXISTS "action" TEXT;
ALTER TABLE "Report" ADD COLUMN IF NOT EXISTS "handledAt" TIMESTAMP(3);
ALTER TABLE "Report" ADD COLUMN IF NOT EXISTS "handledById" TEXT;

ALTER TABLE "SavedSearch" ADD COLUMN IF NOT EXISTS "label" TEXT;
ALTER TABLE "SavedSearch" ADD COLUMN IF NOT EXISTS "lastCheckedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "notifyEmail" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "notifySms" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "warnCount" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS "RateLimit" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "resetAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("key")
);
CREATE INDEX IF NOT EXISTS "RateLimit_resetAt_idx" ON "RateLimit"("resetAt");

