import { api } from '@/lib/api';

export type VoucherType = 'PERCENT' | 'FIXED';

export interface Voucher {
  id: number;
  code: string;
  title: string;
  description: string | null;
  type: VoucherType;
  value: string | number;
  minOrder: string | number;
  maxDiscount: string | number | null;
  isNewUser: boolean;
  isActive: boolean;
  validDays: number | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: { claims: number };
}

export interface AvailableVoucher extends Voucher {
  collected: boolean;
  used: boolean;
  expired: boolean;
  claimExpiresAt: string | null;
}

export interface UserVoucher {
  id: number;
  userId: number;
  voucherId: number;
  usedAt: string | null;
  expiresAt: string | null;
  orderId: number | null;
  createdAt: string;
  voucher: Voucher;
}

export function calculateVoucherDiscount(
  voucher: Pick<Voucher, 'type' | 'value' | 'maxDiscount'>,
  subtotal: number,
): number {
  const val = Number(voucher.value);
  if (!Number.isFinite(val) || val <= 0 || subtotal <= 0) return 0;

  let discount = voucher.type === 'PERCENT' ? (subtotal * val) / 100 : val;
  if (voucher.type === 'PERCENT' && voucher.maxDiscount !== null && voucher.maxDiscount !== undefined) {
    const cap = Number(voucher.maxDiscount);
    if (Number.isFinite(cap) && cap > 0) {
      discount = Math.min(discount, cap);
    }
  }
  return Number(Math.min(discount, subtotal).toFixed(2));
}

export async function fetchAvailableVouchers(): Promise<AvailableVoucher[]> {
  const { data } = await api.get<AvailableVoucher[]>('/vouchers');
  return data;
}

export async function fetchMyVouchers(): Promise<UserVoucher[]> {
  const { data } = await api.get<UserVoucher[]>('/vouchers/my');
  return data;
}

export async function collectVoucher(voucherId: number): Promise<UserVoucher> {
  const { data } = await api.post<UserVoucher>(`/vouchers/${voucherId}/collect`);
  return data;
}

export async function fetchAdminVouchers(): Promise<Voucher[]> {
  const { data } = await api.get<Voucher[]>('/admin/vouchers');
  return data;
}

export async function createAdminVoucher(payload: {
  code: string;
  title: string;
  description?: string;
  type: VoucherType;
  value: number;
  minOrder?: number;
  maxDiscount?: number | null;
  isNewUser?: boolean;
  isActive?: boolean;
  validDays?: number | null;
  expiresAt?: string | null;
}): Promise<Voucher> {
  const { data } = await api.post<Voucher>('/admin/vouchers', payload);
  return data;
}

export async function updateAdminVoucher(
  id: number,
  payload: {
    code?: string;
    title?: string;
    description?: string | null;
    type?: VoucherType;
    value?: number;
    minOrder?: number;
    maxDiscount?: number | null;
    isNewUser?: boolean;
    isActive?: boolean;
    validDays?: number | null;
    expiresAt?: string | null;
  },
): Promise<Voucher> {
  const { data } = await api.patch<Voucher>(`/admin/vouchers/${id}`, payload);
  return data;
}

export async function deleteAdminVoucher(id: number): Promise<{ deleted: true }> {
  const { data } = await api.delete<{ deleted: true }>(`/admin/vouchers/${id}`);
  return data;
}
