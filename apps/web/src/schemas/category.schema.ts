import { z } from 'zod';

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Category name is required')
    .max(50, 'Category name must be 50 characters or fewer'),
  description: z.string().trim().max(500, 'Description must be 500 characters or fewer'),
  imageUrl: z.string().trim().max(500, 'Image URL must be 500 characters or fewer'),
});

export type CategoryFormValues = z.infer<typeof categorySchema>;
