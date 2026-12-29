import { z } from 'zod';

export const profileSchema = z.object({
  name: z.string().trim().max(50, 'Name must be 50 characters or fewer'),
  phone: z.string().trim().max(20, 'Phone number must be 20 characters or fewer'),
});

export type ProfileFormValues = z.infer<typeof profileSchema>;

export const addressSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, 'Label is required')
    .max(30, 'Label must be 30 characters or fewer'),
  fullName: z
    .string()
    .trim()
    .min(1, 'Recipient full name is required')
    .max(50, 'Full name must be 50 characters or fewer'),
  phone: z
    .string()
    .trim()
    .min(1, 'Delivery phone is required')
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
  isDefault: z.boolean(),
});

export type AddressFormValues = z.infer<typeof addressSchema>;
