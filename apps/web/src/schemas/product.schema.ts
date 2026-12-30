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
  sku: z
    .string()
    .trim()
    .min(1, 'Variant SKU is required')
    .max(50, 'Variant SKU must be 50 characters or fewer'),
  name: z
    .string()
    .trim()
    .min(1, 'Variant name is required')
    .max(50, 'Variant name must be 50 characters or fewer'),
  size: z.string().trim().max(20, 'Size must be 20 characters or fewer'),
  color: z.string().trim().max(30, 'Color must be 30 characters or fewer'),
  imageUrl: z.string().trim().max(500, 'Image URL must be 500 characters or fewer'),
  price: nonNegativeNumberString('Variant price'),
  stock: nonNegativeIntString('Stock'),
});

export type ProductVariantFormValues = z.infer<typeof productVariantSchema>;

const discountPercentString = z
  .string()
  .trim()
  .refine((val) => {
    if (val === '') return true;
    const n = Number(val);
    return Number.isInteger(n) && n >= 0 && n <= 90;
  }, 'Discount must be a whole number between 0 and 90');

export const createProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Product name is required')
    .max(100, 'Product name must be 100 characters or fewer'),
  slug: z
    .string()
    .trim()
    .max(5, 'Short name (slug) must be 5 characters or fewer')
    .refine(
      (val) => val === '' || /^[a-z0-9-]+$/i.test(val),
      'Use only letters, numbers, or hyphens',
    ),
  description: z
    .string()
    .trim()
    .min(1, 'Product description is required')
    .max(2000, 'Product description must be 2000 characters or fewer'),
  price: nonNegativeNumberString('Base price'),
  discountPercent: discountPercentString,
  categoryId: z
    .string()
    .trim()
    .min(1, 'Category is required')
    .refine((val) => Number.isInteger(Number(val)) && Number(val) > 0, 'Select a valid category'),
  image: z.string().trim().max(500, 'Image URL must be 500 characters or fewer'),
  isFeatured: z.boolean(),
  isFlashSale: z.boolean(),
  variants: z.array(productVariantSchema),
});

export type CreateProductFormValues = z.infer<typeof createProductSchema>;

export const editProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Product name is required')
    .max(100, 'Product name must be 100 characters or fewer'),
  description: z
    .string()
    .trim()
    .min(1, 'Product description is required')
    .max(2000, 'Product description must be 2000 characters or fewer'),
  price: nonNegativeNumberString('Base price'),
  discountPercent: discountPercentString,
  categoryId: z
    .string()
    .trim()
    .min(1, 'Category is required')
    .refine((val) => Number.isInteger(Number(val)) && Number(val) > 0, 'Select a valid category'),
  image: z.string().trim().max(500, 'Image URL must be 500 characters or fewer'),
  isActive: z.boolean(),
  isFeatured: z.boolean(),
  isFlashSale: z.boolean(),
});

export type EditProductFormValues = z.infer<typeof editProductSchema>;
