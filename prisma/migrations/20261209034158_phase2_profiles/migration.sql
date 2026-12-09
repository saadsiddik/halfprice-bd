-- AlterTable
ALTER TABLE "DiscountTier" ADD COLUMN     "name" TEXT,
ADD COLUMN     "nameBn" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "idDocKey" TEXT,
ADD COLUMN     "idSubmittedAt" TIMESTAMP(3);
