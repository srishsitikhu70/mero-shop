-- AlterTable
ALTER TABLE "Product" ADD COLUMN "flashSaleEndsAt" TIMESTAMP(3);

-- Backfill currently active flash sales to expire in 24 hours
UPDATE "Product"
SET "flashSaleEndsAt" = NOW() + INTERVAL '24 hours'
WHERE "isFlashSale" = true AND "flashSaleEndsAt" IS NULL;
