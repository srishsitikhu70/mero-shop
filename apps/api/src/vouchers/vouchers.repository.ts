import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class VouchersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.voucher.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { claims: true },
        },
      },
    });
  }

  findById(id: number) {
    return this.prisma.voucher.findUnique({ where: { id } });
  }

  findByCode(code: string) {
    return this.prisma.voucher.findUnique({ where: { code } });
  }

  findActiveAvailable() {
    const now = new Date();
    return this.prisma.voucher.findMany({
      where: {
        isActive: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: [{ isNewUser: 'desc' }, { createdAt: 'desc' }],
    });
  }

  findActiveNewUserVouchers() {
    const now = new Date();
    return this.prisma.voucher.findMany({
      where: {
        isActive: true,
        isNewUser: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      select: { id: true, validDays: true, expiresAt: true },
    });
  }

  findUserVouchers(userId: number) {
    return this.prisma.userVoucher.findMany({
      where: { userId },
      include: { voucher: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  findUserVoucherByCode(tx: Prisma.TransactionClient, userId: number, code: string) {
    return tx.userVoucher.findFirst({
      where: {
        userId,
        voucher: { code },
      },
      include: { voucher: true },
    });
  }

  findUserVoucher(userId: number, voucherId: number) {
    return this.prisma.userVoucher.findUnique({
      where: { userId_voucherId: { userId, voucherId } },
    });
  }

  create(data: Prisma.VoucherCreateInput) {
    return this.prisma.voucher.create({ data });
  }

  update(id: number, data: Prisma.VoucherUpdateInput) {
    return this.prisma.voucher.update({ where: { id }, data });
  }

  delete(id: number) {
    return this.prisma.voucher.delete({ where: { id } });
  }

  claimVoucher(userId: number, voucherId: number, expiresAt: Date | null) {
    return this.prisma.userVoucher.create({
      data: { userId, voucherId, expiresAt },
      include: { voucher: true },
    });
  }

  assignManyToUser(
    userId: number,
    claims: Array<{ voucherId: number; expiresAt: Date | null }>,
  ) {
    return this.prisma.userVoucher.createMany({
      data: claims.map((c) => ({ userId, voucherId: c.voucherId, expiresAt: c.expiresAt })),
      skipDuplicates: true,
    });
  }

  markUsed(tx: Prisma.TransactionClient, userVoucherId: number, orderId: number) {
    return tx.userVoucher.update({
      where: { id: userVoucherId },
      data: { usedAt: new Date(), orderId },
    });
  }
}
