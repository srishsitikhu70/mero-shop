import { z } from 'zod';

const emailField = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .max(100, 'Email must be 100 characters or fewer')
  .pipe(z.email('Enter a valid email address'));

export const loginSchema = z.object({
  email: emailField,
  password: z
    .string()
    .min(1, 'Password is required')
    .max(100, 'Password must be 100 characters or fewer'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    name: z.string().trim().max(50, 'Name must be 50 characters or fewer'),
    email: emailField,
    password: z
      .string()
      .min(1, 'Password is required')
      .min(8, 'Password must be at least 8 characters')
      .max(100, 'Password must be 100 characters or fewer'),
    confirmPassword: z
      .string()
      .min(1, 'Please confirm your password')
      .max(100, 'Password must be 100 characters or fewer'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;
