-- HalfPrice BD: upgrade an existing Phase 1 database to Phase 2.
-- Run this ONCE in phpPgAdmin (cPanel → PostgreSQL / phpPgAdmin → SQL) if you already
-- installed Phase 1. Fresh installs don't need it: 01-schema.sql already includes it.
BEGIN;
ALTER TABLE "DiscountTier" ADD COLUMN IF NOT EXISTS "name" TEXT, ADD COLUMN IF NOT EXISTS "nameBn" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "idDocKey" TEXT, ADD COLUMN IF NOT EXISTS "idSubmittedAt" TIMESTAMP(3);

UPDATE "DiscountTier" SET name = 'Half Price',  "nameBn" = 'অর্ধেক দাম', color = '#12A150' WHERE percent = 50;
UPDATE "DiscountTier" SET name = 'Super Saver', "nameBn" = 'সুপার সেভার', color = '#2F6BFF' WHERE percent = 60;
UPDATE "DiscountTier" SET name = 'Mega Deal',   "nameBn" = 'মেগা ডিল',   color = '#E0337E' WHERE percent = 70;
UPDATE "DiscountTier" SET name = 'Steal Deal',  "nameBn" = 'জলের দামে',  color = '#F26A00' WHERE percent = 80;

COMMIT;
