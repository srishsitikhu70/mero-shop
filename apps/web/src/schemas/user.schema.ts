import { z } from 'zod';

export const ROLE_VALUES = ['ADMIN', 'STAFF', 'CUSTOMER'] as const;

export const createUserSchema = z.object({
  name: z.string().trim().max(50, 'Name must be 50 characters or fewer'),
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .max(100, 'Email must be 100 characters or fewer')
    .pipe(z.email('Enter a valid email address')),
  password: z
    .string()
    .min(1, 'Password is required')
    .min(8, 'Password must be at least 8 characters')
    .max(100, 'Password must be 100 characters or fewer'),
  role: z.enum(ROLE_VALUES),
});

export type CreateUserFormValues = z.infer<typeof createUserSchema>;

export const editUserSchema = z.object({
  name: z.string().trim().max(50, 'Name must be 50 characters or fewer'),
  role: z.enum(ROLE_VALUES),
  isActive: z.boolean(),
});

export type EditUserFormValues = z.infer<typeof editUserSchema>;

export const editCustomerSchema = z.object({
  name: z.string().trim().max(50, 'Name must be 50 characters or fewer'),
  isActive: z.boolean(),
});

export type EditCustomerFormValues = z.infer<typeof editCustomerSchema>;
