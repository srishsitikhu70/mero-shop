import { z } from 'zod';

export const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Your name is required')
    .max(50, 'Name must be 50 characters or fewer'),
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .max(100, 'Email must be 100 characters or fewer')
    .pipe(z.email('Enter a valid email address')),
  productSlug: z.string().trim().max(100, 'Product slug must be 100 characters or fewer'),
  subject: z
    .string()
    .trim()
    .min(1, 'Subject is required')
    .max(100, 'Subject must be 100 characters or fewer'),
  message: z
    .string()
    .trim()
    .min(1, 'Message is required')
    .max(2000, 'Message must be 2000 characters or fewer'),
});

export type ContactFormValues = z.infer<typeof contactSchema>;
