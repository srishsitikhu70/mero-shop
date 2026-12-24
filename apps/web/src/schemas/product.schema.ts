import { z } from 'zod';

const nonNegativeNumberString = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .refine((val) => {
      const n = Number(val);
      return Number.isFinite(n) && n >= 0;
    }, `${label} must be a non-negative number`);

const nonNegativeIntString = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .refine((val) => {
      const n = Number(val);
      return Number.isInteger(n) && n >= 0;
    }, `${label} must be a non-negative whole number`);

export const productVariantSchema = z.object({
  sku: z.string().trim().min(1, 'Variant SKU is required'),
  name: z.string().trim().min(1, 'Variant name is required'),
  size: z.string().trim(),
  color: z.string().trim(),
  imageUrl: z.string().trim(),
  price: nonNegativeNumberString('Variant price'),
  stock: nonNegativeIntString('Stock'),
});

export type ProductVariantFormValues = z.infer<typeof productVariantSchema>;

export const createProductSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required'),
  description: z.string().trim().min(1, 'Product description is required'),
  price: nonNegativeNumberString('Base price'),
  categoryId: z
    .string()
    .trim()
    .min(1, 'Category is required')
    .refine((val) => Number.isInteger(Number(val)) && Number(val) > 0, 'Select a valid category'),
  image: z.string().trim(),
  isFeatured: z.boolean(),
  isFlashSale: z.boolean(),
  variants: z.array(productVariantSchema),
});

export type CreateProductFormValues = z.infer<typeof createProductSchema>;

export const editProductSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required'),
  description: z.string().trim().min(1, 'Product description is required'),
  price: nonNegativeNumberString('Base price'),
  categoryId: z
    .string()
    .trim()
    .min(1, 'Category is required')
    .refine((val) => Number.isInteger(Number(val)) && Number(val) > 0, 'Select a valid category'),
  image: z.string().trim(),
  isActive: z.boolean(),
  isFeatured: z.boolean(),
  isFlashSale: z.boolean(),
});

export type EditProductFormValues = z.infer<typeof editProductSchema>;
