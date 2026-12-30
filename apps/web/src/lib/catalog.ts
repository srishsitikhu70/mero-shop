import { api } from '@/lib/api';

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

export interface Review {
  id: number;
  productId: number;
  userId: number | null;
  author: string;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductReviewsResponse {
  reviews: Review[];
  totalReviews: number;
  averageRating: number;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  description: string;
  basePrice: string | number;
  discountPercent?: number;
  images: string[];
  isActive: boolean;
  isFeatured?: boolean;
  isFlashSale?: boolean;
  flashSaleEndsAt?: string | null;
  averageRating?: number;
  reviewCount?: number;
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
  maxProductPrice?: number;
}

export type ProductSort = 'newest' | 'price_asc' | 'price_desc';

export function getDiscountedPrice(price: string | number, discountPercent = 0): number {
  const num = Number(price);
  if (!Number.isFinite(num)) return 0;
  const pct = Math.max(0, Math.min(90, Number(discountPercent) || 0));
  return Number((num * (1 - pct / 100)).toFixed(2));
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
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
}): Promise<PaginatedProducts> {
  const { data } = await api.get<PaginatedProducts>('/products', {
    params: {
      page: params.page || undefined,
      limit: params.limit || undefined,
      category: params.category || undefined,
      search: params.search || undefined,
      sort: params.sort || undefined,
      featured: params.featured ? 'true' : undefined,
      flashSale: params.flashSale ? 'true' : undefined,
      minPrice: params.minPrice !== undefined ? params.minPrice : undefined,
      maxPrice: params.maxPrice !== undefined ? params.maxPrice : undefined,
      minRating: params.minRating !== undefined ? params.minRating : undefined,
    },
  });
  return data;
}

export async function fetchProductBySlug(slug: string): Promise<Product> {
  const { data } = await api.get<Product>(`/products/${encodeURIComponent(slug)}`);
  return data;
}

export async function fetchProductReviews(slug: string): Promise<ProductReviewsResponse> {
  const { data } = await api.get<ProductReviewsResponse>(
    `/products/${encodeURIComponent(slug)}/reviews`,
  );
  return data;
}

export async function createProductReview(
  slug: string,
  payload: { author?: string; rating: number; comment: string },
): Promise<Review> {
  const { data } = await api.post<Review>(
    `/products/${encodeURIComponent(slug)}/reviews`,
    payload,
  );
  return data;
}
