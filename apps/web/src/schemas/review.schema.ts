import { z } from 'zod';

export const reviewSchema = z.object({
  author: z.string().trim().max(80, 'Name must be 80 characters or fewer'),
  rating: z
    .number()
    .int('Rating must be a whole number')
    .min(1, 'Rating must be between 1 and 5')
    .max(5, 'Rating must be between 1 and 5'),
  comment: z
    .string()
    .trim()
    .min(1, 'Review comment is required')
    .max(2000, 'Comment must be 2000 characters or fewer'),
});

export type ReviewFormValues = z.infer<typeof reviewSchema>;
