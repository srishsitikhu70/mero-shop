-- AlterTable
ALTER TABLE "Voucher" ADD COLUMN "validDays" INTEGER;

-- AlterTable
ALTER TABLE "UserVoucher" ADD COLUMN "expiresAt" TIMESTAMP(3);
