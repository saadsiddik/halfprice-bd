-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "deliveryOptions" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "moderatorNote" TEXT,
ADD COLUMN     "proofKey" TEXT,
ADD COLUMN     "submittedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ModerationAction" ADD COLUMN     "newOriginalPrice" INTEGER,
ADD COLUMN     "oldOriginalPrice" INTEGER;

-- CreateIndex
CREATE INDEX "Listing_status_submittedAt_idx" ON "Listing"("status", "submittedAt");
