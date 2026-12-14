import { API_URL } from '@/lib/auth';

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
  const num = Number(value);
  return `$${Number.isFinite(num) ? num.toFixed(2) : '0.00'}`;
}

export async function fetchCategories(): Promise<Category[]> {
  const res = await fetch(`${API_URL}/categories`, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Failed to load categories');
  }
  return (await res.json()) as Category[];
}

export async function fetchProducts(params: {
  page?: number;
  limit?: number;
  category?: string;
  search?: string;
  sort?: ProductSort;
}): Promise<PaginatedProducts> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.category) qs.set('category', params.category);
  if (params.search) qs.set('search', params.search);
  if (params.sort) qs.set('sort', params.sort);

  const query = qs.toString();
  const res = await fetch(`${API_URL}/products${query ? `?${query}` : ''}`, {
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error('Failed to load products');
  }
  return (await res.json()) as PaginatedProducts;
}

export async function fetchProductBySlug(slug: string): Promise<Product> {
  const res = await fetch(`${API_URL}/products/${encodeURIComponent(slug)}`, {
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error('Product not found');
  }
  return (await res.json()) as Product;
}
