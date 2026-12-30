import { z } from 'zod';

export const voucherSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, 'Voucher code is required')
      .max(30, 'Code must be 30 characters or fewer')
      .refine(
        (val) => /^[A-Za-z0-9_-]+$/.test(val),
        'Use only letters, numbers, hyphens, or underscores',
      ),
    title: z
      .string()
      .trim()
      .min(1, 'Title is required')
      .max(80, 'Title must be 80 characters or fewer'),
    description: z.string().trim().max(300, 'Description must be 300 characters or fewer'),
    type: z.enum(['PERCENT', 'FIXED']),
    value: z
      .string()
      .trim()
      .min(1, 'Discount value is required')
      .refine((val) => Number.isFinite(Number(val)) && Number(val) > 0, 'Value must be greater than 0'),
    minOrder: z
      .string()
      .trim()
      .refine(
        (val) => val === '' || (Number.isFinite(Number(val)) && Number(val) >= 0),
        'Minimum order must be 0 or greater',
      ),
    maxDiscount: z
      .string()
      .trim()
      .refine(
        (val) => val === '' || (Number.isFinite(Number(val)) && Number(val) >= 0),
        'Max discount must be 0 or greater',
      ),
    isNewUser: z.boolean(),
    isActive: z.boolean(),
    validDays: z
      .string()
      .trim()
      .refine((val) => {
        if (val === '') return true;
        const n = Number(val);
        return Number.isInteger(n) && n >= 1 && n <= 365;
      }, 'Valid days must be a whole number between 1 and 365'),
    expiresAt: z.string().trim(),
  })
  .refine(
    (data) => data.type !== 'PERCENT' || Number(data.value) <= 90,
    { message: 'Percentage voucher cannot exceed 90%', path: ['value'] },
  );

export type VoucherFormValues = z.infer<typeof voucherSchema>;
