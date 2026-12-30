import { BadRequestException } from '@nestjs/common';
import { optionalText, parsePrice, requireText } from '../../common/dto/validation.util.js';
import { VoucherType } from '../../generated/prisma/enums.js';

export interface CreateVoucherDto {
  code: string;
  title: string;
  description?: string;
  type?: VoucherType;
  value: number | string;
  minOrder?: number | string;
  maxDiscount?: number | string | null;
  isNewUser?: boolean;
  isActive?: boolean;
  validDays?: number | string | null;
  expiresAt?: string | null;
}

export interface UpdateVoucherDto {
  code?: string;
  title?: string;
  description?: string | null;
  type?: VoucherType;
  value?: number | string;
  minOrder?: number | string;
  maxDiscount?: number | string | null;
  isNewUser?: boolean;
  isActive?: boolean;
  validDays?: number | string | null;
  expiresAt?: string | null;
}

const CODE_PATTERN = /^[A-Z0-9_-]+$/;

function normalizeCode(raw: unknown): string {
  const code = requireText(raw, 'Voucher code', 30).toUpperCase();
  if (!CODE_PATTERN.test(code)) {
    throw new BadRequestException(
      'Voucher code can only contain letters, numbers, hyphens, or underscores',
    );
  }
  return code;
}

function parseVoucherType(raw: unknown): VoucherType {
  if (raw === undefined || raw === null) {
    return VoucherType.PERCENT;
  }
  if (!Object.values(VoucherType).includes(raw as VoucherType)) {
    throw new BadRequestException('Voucher type must be PERCENT or FIXED');
  }
  return raw as VoucherType;
}

function parseVoucherValue(raw: unknown, type: VoucherType): string {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) {
    throw new BadRequestException('Voucher value must be greater than 0');
  }
  if (type === VoucherType.PERCENT && num > 90) {
    throw new BadRequestException('Percentage voucher cannot exceed 90%');
  }
  return num.toFixed(2);
}

function parseValidDays(raw: unknown): number | null {
  if (raw === undefined || raw === null || raw === '') {
    return null;
  }
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 1 || num > 365) {
    throw new BadRequestException('Valid days after claim must be a whole number between 1 and 365');
  }
  return num;
}

export function computeClaimExpiresAt(voucher: {
  validDays?: number | null;
  expiresAt?: Date | null;
}): Date | null {
  const fromValidDays =
    voucher.validDays && voucher.validDays > 0
      ? new Date(Date.now() + voucher.validDays * 24 * 60 * 60 * 1000)
      : null;

  if (fromValidDays && voucher.expiresAt) {
    return fromValidDays.getTime() < voucher.expiresAt.getTime()
      ? fromValidDays
      : voucher.expiresAt;
  }
  return fromValidDays ?? voucher.expiresAt ?? null;
}

function parseExpiresAt(raw: unknown): Date | null {
  if (raw === undefined || raw === null || raw === '') {
    return null;
  }
  if (typeof raw !== 'string' && typeof raw !== 'number' && !(raw instanceof Date)) {
    throw new BadRequestException('Invalid expiry date');
  }
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException('Invalid expiry date');
  }
  return date;
}

export function validateCreateVoucherDto(dto: CreateVoucherDto) {
  const type = parseVoucherType(dto?.type);
  return {
    code: normalizeCode(dto?.code),
    title: requireText(dto?.title, 'Title', 80),
    description: optionalText(dto?.description, 'Description', 300),
    type,
    value: parseVoucherValue(dto?.value, type),
    minOrder:
      dto?.minOrder !== undefined && dto?.minOrder !== ''
        ? parsePrice(dto.minOrder, 'Minimum order')
        : '0.00',
    maxDiscount:
      dto?.maxDiscount !== undefined && dto?.maxDiscount !== null && dto?.maxDiscount !== ''
        ? parsePrice(dto.maxDiscount, 'Max discount')
        : null,
    isNewUser: Boolean(dto?.isNewUser),
    isActive: dto?.isActive !== undefined ? Boolean(dto.isActive) : true,
    validDays: parseValidDays(dto?.validDays),
    expiresAt: parseExpiresAt(dto?.expiresAt),
  };
}

export function validateUpdateVoucherDto(dto: UpdateVoucherDto, existingType: VoucherType) {
  const nextType = dto?.type !== undefined ? parseVoucherType(dto.type) : existingType;
  return {
    code: dto?.code !== undefined ? normalizeCode(dto.code) : undefined,
    title: dto?.title !== undefined ? requireText(dto.title, 'Title', 80) : undefined,
    description:
      dto?.description !== undefined
        ? optionalText(dto.description, 'Description', 300)
        : undefined,
    type: dto?.type !== undefined ? nextType : undefined,
    value: dto?.value !== undefined ? parseVoucherValue(dto.value, nextType) : undefined,
    minOrder:
      dto?.minOrder !== undefined && dto?.minOrder !== ''
        ? parsePrice(dto.minOrder, 'Minimum order')
        : undefined,
    maxDiscount:
      dto?.maxDiscount !== undefined
        ? dto.maxDiscount === null || dto.maxDiscount === ''
          ? null
          : parsePrice(dto.maxDiscount, 'Max discount')
        : undefined,
    isNewUser:
      dto?.isNewUser !== undefined
        ? (() => {
            if (typeof dto.isNewUser !== 'boolean') {
              throw new BadRequestException('isNewUser must be a boolean');
            }
            return dto.isNewUser;
          })()
        : undefined,
    isActive:
      dto?.isActive !== undefined
        ? (() => {
            if (typeof dto.isActive !== 'boolean') {
              throw new BadRequestException('isActive must be a boolean');
            }
            return dto.isActive;
          })()
        : undefined,
    validDays: dto?.validDays !== undefined ? parseValidDays(dto.validDays) : undefined,
    expiresAt: dto?.expiresAt !== undefined ? parseExpiresAt(dto.expiresAt) : undefined,
  };
}

export function calculateVoucherDiscount(
  voucher: {
    type: VoucherType;
    value: { toString(): string } | number | string;
    maxDiscount?: { toString(): string } | number | string | null;
  },
  subtotal: number,
): number {
  const val = Number(voucher.value);
  if (!Number.isFinite(val) || val <= 0 || subtotal <= 0) {
    return 0;
  }

  let discount =
    voucher.type === VoucherType.PERCENT ? (subtotal * val) / 100 : val;

  if (voucher.type === VoucherType.PERCENT && voucher.maxDiscount !== null && voucher.maxDiscount !== undefined) {
    const cap = Number(voucher.maxDiscount);
    if (Number.isFinite(cap) && cap > 0) {
      discount = Math.min(discount, cap);
    }
  }

  return Number(Math.min(discount, subtotal).toFixed(2));
}
