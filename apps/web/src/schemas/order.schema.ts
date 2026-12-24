import { z } from 'zod';

export const ORDER_STATUS_VALUES = [
  'PENDING',
  'CONFIRMED',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
] as const;

export const PAYMENT_STATUS_VALUES = ['PENDING', 'PAID', 'FAILED'] as const;

export const editOrderSchema = z.object({
  orderStatus: z.enum(ORDER_STATUS_VALUES),
  paymentStatus: z.enum(PAYMENT_STATUS_VALUES),
});

export type EditOrderFormValues = z.infer<typeof editOrderSchema>;

export const checkoutSchema = z.object({
  fullName: z.string().trim(),
  phone: z.string().trim(),
  street: z.string().trim(),
  city: z.string().trim(),
  state: z.string().trim(),
  postalCode: z.string().trim(),
  deliveryNotes: z.string().trim(),
});

export type CheckoutFormValues = z.infer<typeof checkoutSchema>;

export const shippingAddressRequiredSchema = z.object({
  fullName: z.string().trim().min(1, 'Full name is required'),
  phone: z.string().trim().min(1, 'Phone number is required'),
  street: z.string().trim().min(1, 'Street address is required'),
  city: z.string().trim().min(1, 'City is required'),
  state: z.string().trim().min(1, 'State / Province is required'),
  postalCode: z.string().trim().min(1, 'Postal code is required'),
});
