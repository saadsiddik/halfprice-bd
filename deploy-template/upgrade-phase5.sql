-- HalfPrice BD: upgrade an existing Phase 4 database to Phase 5 (ordering, payments, reviews, chat).
-- Run this ONCE in phpPgAdmin (cPanel → PostgreSQL / phpPgAdmin → SQL) if you already
-- installed Phase 4. Coming from an older phase? Run the earlier upgrade files first, in order.
-- Fresh installs don't need it: 01-schema.sql already includes it. Safe to run twice.

DROP INDEX IF EXISTS "Conversation_sellerId_idx";
ALTER TABLE "Conversation" ADD COLUMN IF NOT EXISTS "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "cancelReason" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "checkoutId" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "completedAt" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "deliveredAt" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "paidAt" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "trackingNumber" TEXT;

CREATE TABLE IF NOT EXISTS "CartItem" (
    "userId" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "qty" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CartItem_pkey" PRIMARY KEY ("userId","listingId")
);

CREATE TABLE IF NOT EXISTS "Checkout" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "buyerId" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "amount" INTEGER NOT NULL,
    "provider" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "valId" TEXT,
    "trxId" TEXT,
    "raw" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Checkout_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Checkout_code_key" ON "Checkout"("code");
CREATE UNIQUE INDEX IF NOT EXISTS "Checkout_valId_key" ON "Checkout"("valId");
CREATE UNIQUE INDEX IF NOT EXISTS "Checkout_trxId_key" ON "Checkout"("trxId");
CREATE INDEX IF NOT EXISTS "Checkout_buyerId_idx" ON "Checkout"("buyerId");
CREATE INDEX IF NOT EXISTS "Checkout_status_idx" ON "Checkout"("status");
CREATE INDEX IF NOT EXISTS "Conversation_sellerId_lastMessageAt_idx" ON "Conversation"("sellerId", "lastMessageAt");
CREATE INDEX IF NOT EXISTS "Conversation_buyerId_lastMessageAt_idx" ON "Conversation"("buyerId", "lastMessageAt");
CREATE INDEX IF NOT EXISTS "Order_checkoutId_idx" ON "Order"("checkoutId");
CREATE INDEX IF NOT EXISTS "Order_status_deliveredAt_idx" ON "Order"("status", "deliveredAt");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Order_checkoutId_fkey') THEN
    ALTER TABLE "Order" ADD CONSTRAINT "Order_checkoutId_fkey" FOREIGN KEY ("checkoutId") REFERENCES "Checkout"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CartItem_userId_fkey') THEN
    ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CartItem_listingId_fkey') THEN
    ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Checkout_buyerId_fkey') THEN
    ALTER TABLE "Checkout" ADD CONSTRAINT "Checkout_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- Automatic events (auto-complete, unpaid timeout) have no user.
ALTER TABLE "OrderEvent" DROP CONSTRAINT IF EXISTS "OrderEvent_byUserId_fkey";
ALTER TABLE "OrderEvent" ALTER COLUMN "byUserId" DROP NOT NULL;
ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_byUserId_fkey" FOREIGN KEY ("byUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
