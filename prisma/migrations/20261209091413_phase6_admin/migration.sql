-- AlterTable
ALTER TABLE "Banner" ADD COLUMN     "titleBn" TEXT;

-- AlterTable
ALTER TABLE "Payout" ADD COLUMN     "handledById" TEXT,
ADD COLUMN     "note" TEXT,
ADD COLUMN     "reference" TEXT;

-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "action" TEXT,
ADD COLUMN     "handledAt" TIMESTAMP(3),
ADD COLUMN     "handledById" TEXT;

-- AlterTable
ALTER TABLE "SavedSearch" ADD COLUMN     "label" TEXT,
ADD COLUMN     "lastCheckedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "notifyEmail" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notifySms" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "warnCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "RateLimit" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "resetAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "RateLimit_resetAt_idx" ON "RateLimit"("resetAt");
