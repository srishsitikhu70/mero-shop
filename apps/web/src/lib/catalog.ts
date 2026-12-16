import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/currency';

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  _count?: { products: number };
}

export interface ProductVariant {
  id: number;
  productId: number;
  sku: string;
  name: string;
  size: string | null;
  color: string | null;
  ImageUrl?: string | null;
  price: string | number;
  stock: number;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  description: string;
  basePrice: string | number;
  images: string[];
  isActive: boolean;
  isFeatured?: boolean;
  isFlashSale?: boolean;
  categoryId: number;
  category: Category;
  variants: ProductVariant[];
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedProducts {
  items: Product[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export type ProductSort = 'newest' | 'price_asc' | 'price_desc';

export function formatPrice(value: string | number): string {
  return formatCurrency(value);
}

export async function fetchCategories(): Promise<Category[]> {
  const { data } = await api.get<Category[]>('/categories');
  return data;
}

export async function fetchProducts(params: {
  page?: number;
  limit?: number;
  category?: string;
  search?: string;
  sort?: ProductSort;
  featured?: boolean;
  flashSale?: boolean;
}): Promise<PaginatedProducts> {
  const { data } = await api.get<PaginatedProducts>('/products', {
    params: {
      page: params.page || undefined,
      limit: params.limit || undefined,
      category: params.category || undefined,
      search: params.search || undefined,
      sort: params.sort || undefined,
    },
  });
  return data;
}

export async function fetchProductBySlug(slug: string): Promise<Product> {
  const { data } = await api.get<Product>(`/products/${encodeURIComponent(slug)}`);
  return data;
}
