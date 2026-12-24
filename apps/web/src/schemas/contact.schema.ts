import { z } from 'zod';

export const contactSchema = z.object({
  name: z.string().trim().min(1, 'Your name is required'),
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .pipe(z.email('Enter a valid email address')),
  productSlug: z.string().trim(),
  subject: z.string().trim().min(1, 'Subject is required'),
  message: z.string().trim().min(1, 'Message is required'),
});

export type ContactFormValues = z.infer<typeof contactSchema>;
