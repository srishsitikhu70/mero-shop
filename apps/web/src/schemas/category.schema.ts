import { z } from 'zod';

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required'),
  description: z.string().trim(),
  imageUrl: z.string().trim(),
});

export type CategoryFormValues = z.infer<typeof categorySchema>;
