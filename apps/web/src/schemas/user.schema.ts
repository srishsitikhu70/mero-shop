import { z } from 'zod';

export const ROLE_VALUES = ['ADMIN', 'STAFF', 'CUSTOMER'] as const;

export const createUserSchema = z.object({
  name: z.string().trim(),
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .pipe(z.email('Enter a valid email address')),
  password: z
    .string()
    .min(1, 'Password is required')
    .min(8, 'Password must be at least 8 characters'),
  role: z.enum(ROLE_VALUES),
});

export type CreateUserFormValues = z.infer<typeof createUserSchema>;

export const editUserSchema = z.object({
  name: z.string().trim(),
  role: z.enum(ROLE_VALUES),
  isActive: z.boolean(),
});

export type EditUserFormValues = z.infer<typeof editUserSchema>;

export const editCustomerSchema = z.object({
  name: z.string().trim(),
  isActive: z.boolean(),
});

export type EditCustomerFormValues = z.infer<typeof editCustomerSchema>;
