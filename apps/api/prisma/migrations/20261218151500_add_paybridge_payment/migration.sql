-- AlterEnum
ALTER TYPE "PaymentMethod" ADD VALUE IF NOT EXISTS 'PAYBRIDGE';

-- AlterTable
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "paymentSessionId" TEXT;
