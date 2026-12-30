import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  computeClaimExpiresAt,
  type CreateVoucherDto,
  type UpdateVoucherDto,
  validateCreateVoucherDto,
  validateUpdateVoucherDto,
} from './dto/vouchers.dto.js';
import { VouchersRepository } from './vouchers.repository.js';

@Injectable()
export class VouchersService {
  constructor(private readonly vouchersRepository: VouchersRepository) {}

  listAllForAdmin() {
    return this.vouchersRepository.findAll();
  }

  async create(dto: CreateVoucherDto) {
    const data = validateCreateVoucherDto(dto);
    const existing = await this.vouchersRepository.findByCode(data.code);
    if (existing) {
      throw new ConflictException(`Voucher code "${data.code}" already exists`);
    }
    return this.vouchersRepository.create(data);
  }

  async update(id: number, dto: UpdateVoucherDto) {
    const existing = await this.vouchersRepository.findById(id);
    if (!existing) {
      throw new NotFoundException('Voucher not found');
    }

    const data = validateUpdateVoucherDto(dto, existing.type);
    if (data.code && data.code !== existing.code) {
      const conflict = await this.vouchersRepository.findByCode(data.code);
      if (conflict) {
        throw new ConflictException(`Voucher code "${data.code}" already exists`);
      }
    }

    return this.vouchersRepository.update(id, data);
  }

  async remove(id: number): Promise<{ deleted: true }> {
    const existing = await this.vouchersRepository.findById(id);
    if (!existing) {
      throw new NotFoundException('Voucher not found');
    }
    await this.vouchersRepository.delete(id);
    return { deleted: true };
  }

  async listAvailableForUser(userId: number) {
    const [vouchers, userClaims] = await Promise.all([
      this.vouchersRepository.findActiveAvailable(),
      this.vouchersRepository.findUserVouchers(userId),
    ]);

    const claimMap = new Map(userClaims.map((c) => [c.voucherId, c]));
    const now = Date.now();
    return vouchers.map((v) => {
      const claim = claimMap.get(v.id);
      const expired = Boolean(claim?.expiresAt && claim.expiresAt.getTime() <= now);
      return {
        ...v,
        collected: Boolean(claim),
        used: Boolean(claim?.usedAt),
        expired,
        claimExpiresAt: claim?.expiresAt ?? null,
      };
    });
  }

  listMyVouchers(userId: number) {
    return this.vouchersRepository.findUserVouchers(userId);
  }

  async collectVoucher(userId: number, voucherId: number) {
    const voucher = await this.vouchersRepository.findById(voucherId);
    if (!voucher || !voucher.isActive) {
      throw new NotFoundException('Voucher not found or inactive');
    }
    if (voucher.expiresAt && voucher.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('This voucher has expired');
    }

    const existing = await this.vouchersRepository.findUserVoucher(userId, voucherId);
    if (existing) {
      throw new ConflictException('You have already collected this voucher');
    }

    return this.vouchersRepository.claimVoucher(
      userId,
      voucherId,
      computeClaimExpiresAt(voucher),
    );
  }

  async assignNewUserVouchers(userId: number): Promise<void> {
    const newUserVouchers = await this.vouchersRepository.findActiveNewUserVouchers();
    if (newUserVouchers.length === 0) return;
    await this.vouchersRepository.assignManyToUser(
      userId,
      newUserVouchers.map((v) => ({
        voucherId: v.id,
        expiresAt: computeClaimExpiresAt(v),
      })),
    );
  }
}
