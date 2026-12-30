import { api } from '@/lib/api';
import type { Category, Product } from '@/lib/catalog';
import type { Order, OrderStatus, PaymentStatus } from '@/lib/orders';

export interface AdminStats {
  collectedRevenue: string;
  pendingCodRevenue: string;
  totalOrders: number;
  lowStockCount: number;
  lowStockVariants: Array<{
    id: number;
    sku: string;
    name: string;
    stock: number;
    product: { id: number; name: string; slug: string };
  }>;
  ordersByStatus: Array<{
    status: OrderStatus;
    count: number;
  }>;
  revenueSeries: Array<{
    date: string;
    collected: number;
    pending: number;
  }>;
}

export interface AdminOrder extends Order {
  user: {
    id: number;
    email: string;
    name: string | null;
  } | null;
}

export async function fetchAdminStats(): Promise<AdminStats> {
  const { data } = await api.get<AdminStats>('/admin/stats');
  return data;
}

export async function fetchAdminOrders(): Promise<AdminOrder[]> {
  const { data } = await api.get<AdminOrder[]>('/admin/orders');
  return data;
}

export async function updateAdminOrderStatus(
  orderId: number,
  orderStatus: OrderStatus,
): Promise<AdminOrder> {
  const { data } = await api.patch<AdminOrder>(`/admin/orders/${orderId}/status`, { orderStatus });
  return data;
}

export async function markAdminOrderPayment(
  orderId: number,
  paymentStatus: PaymentStatus,
): Promise<AdminOrder> {
  const { data } = await api.patch<AdminOrder>(`/admin/orders/${orderId}/payment`, {
    paymentStatus,
  });
  return data;
}

export async function fetchAdminProducts(): Promise<Product[]> {
  const { data } = await api.get<Product[]>('/admin/products');
  return data;
}

export async function createAdminProduct(payload: {
  name: string;
  slug?: string;
  description: string;
  basePrice: number;
  discountPercent?: number;
  categoryId: number;
  images: string[];
  isFeatured?: boolean;
  isFlashSale?: boolean;
  variants: Array<{
    sku: string;
    name: string;
    size?: string;
    color?: string;
    imageUrl?: string;
    price: number;
    stock: number;
  }>;
}): Promise<Product> {
  const { data } = await api.post<Product>('/admin/products', payload);
  return data;
}

export async function updateAdminProductStatus(
  productId: number,
  isActive: boolean,
): Promise<Product> {
  const { data } = await api.patch<Product>(`/admin/products/${productId}`, { isActive });
  return data;
}

export async function updateAdminProduct(
  productId: number,
  payload: {
    name?: string;
    description?: string;
    basePrice?: number;
    discountPercent?: number;
    categoryId?: number;
    isActive?: boolean;
    isFeatured?: boolean;
    isFlashSale?: boolean;
    images?: string[];
  },
): Promise<Product> {
  const { data } = await api.patch<Product>(`/admin/products/${productId}`, payload);
  return data;
}

export async function deleteAdminProduct(productId: number): Promise<{ deleted: true }> {
  const { data } = await api.delete<{ deleted: true }>(`/admin/products/${productId}`);
  return data;
}

export async function deleteAdminOrder(orderId: number): Promise<{ deleted: true }> {
  const { data } = await api.delete<{ deleted: true }>(`/admin/orders/${orderId}`);
  return data;
}

export async function updateAdminVariantStock(variantId: number, stock: number) {
  const { data } = await api.patch(`/admin/variants/${variantId}/stock`, { stock });
  return data;
}

export async function createAdminVariant(
  productId: number,
  payload: {
    sku: string;
    name: string;
    size?: string;
    color?: string;
    imageUrl?: string;
    price: number;
    stock: number;
  },
) {
  const { data } = await api.post(`/admin/products/${productId}/variants`, payload);
  return data;
}

export async function createAdminCategory(payload: {
  name: string;
  description?: string;
  imageUrl?: string;
}): Promise<Category> {
  const { data } = await api.post<Category>('/admin/categories', payload);
  return data;
}

export async function updateAdminCategory(
  categoryId: number,
  payload: {
    name?: string;
    description?: string;
    imageUrl?: string;
  },
): Promise<Category> {
  const { data } = await api.patch<Category>(`/admin/categories/${categoryId}`, payload);
  return data;
}

export async function deleteAdminCategory(categoryId: number): Promise<{ deleted: true }> {
  const { data } = await api.delete<{ deleted: true }>(`/admin/categories/${categoryId}`);
  return data;
}
