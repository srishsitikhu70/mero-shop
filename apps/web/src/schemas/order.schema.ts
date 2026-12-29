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
  fullName: z.string().trim().max(50, 'Full name must be 50 characters or fewer'),
  phone: z.string().trim().max(20, 'Phone number must be 20 characters or fewer'),
  street: z.string().trim().max(150, 'Street address must be 150 characters or fewer'),
  city: z.string().trim().max(50, 'City must be 50 characters or fewer'),
  state: z.string().trim().max(50, 'State / Province must be 50 characters or fewer'),
  postalCode: z.string().trim().max(20, 'Postal code must be 20 characters or fewer'),
  deliveryNotes: z.string().trim().max(500, 'Delivery notes must be 500 characters or fewer'),
});

export type CheckoutFormValues = z.infer<typeof checkoutSchema>;

export const shippingAddressRequiredSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, 'Full name is required')
    .max(50, 'Full name must be 50 characters or fewer'),
  phone: z
    .string()
    .trim()
    .min(1, 'Phone number is required')
    .max(20, 'Phone number must be 20 characters or fewer'),
  street: z
    .string()
    .trim()
    .min(1, 'Street address is required')
    .max(150, 'Street address must be 150 characters or fewer'),
  city: z
    .string()
    .trim()
    .min(1, 'City is required')
    .max(50, 'City must be 50 characters or fewer'),
  state: z
    .string()
    .trim()
    .min(1, 'State / Province is required')
    .max(50, 'State / Province must be 50 characters or fewer'),
  postalCode: z
    .string()
    .trim()
    .min(1, 'Postal code is required')
    .max(20, 'Postal code must be 20 characters or fewer'),
});
