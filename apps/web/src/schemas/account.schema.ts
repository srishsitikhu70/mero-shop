import { z } from 'zod';

export const profileSchema = z.object({
  name: z.string().trim(),
  phone: z.string().trim(),
});

export type ProfileFormValues = z.infer<typeof profileSchema>;

export const addressSchema = z.object({
  label: z.string().trim().min(1, 'Label is required'),
  fullName: z.string().trim().min(1, 'Recipient full name is required'),
  phone: z.string().trim().min(1, 'Delivery phone is required'),
  street: z.string().trim().min(1, 'Street address is required'),
  city: z.string().trim().min(1, 'City is required'),
  state: z.string().trim().min(1, 'State / Province is required'),
  postalCode: z.string().trim().min(1, 'Postal code is required'),
  isDefault: z.boolean(),
});

export type AddressFormValues = z.infer<typeof addressSchema>;
