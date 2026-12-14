import { apiFetch } from '@/lib/auth';
import type { Product } from '@/lib/catalog';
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
}

export interface AdminOrder extends Order {
  user: {
    id: number;
    email: string;
    name: string | null;
  };
}

export function fetchAdminStats(): Promise<AdminStats> {
  return apiFetch<AdminStats>('/admin/stats');
}

export function fetchAdminOrders(): Promise<AdminOrder[]> {
  return apiFetch<AdminOrder[]>('/admin/orders');
}

export function updateAdminOrderStatus(
  orderId: number,
  orderStatus: OrderStatus,
): Promise<AdminOrder> {
  return apiFetch<AdminOrder>(`/admin/orders/${orderId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ orderStatus }),
  });
}

export function markAdminOrderPayment(
  orderId: number,
  paymentStatus: PaymentStatus,
): Promise<AdminOrder> {
  return apiFetch<AdminOrder>(`/admin/orders/${orderId}/payment`, {
    method: 'PATCH',
    body: JSON.stringify({ paymentStatus }),
  });
}

export function fetchAdminProducts(): Promise<Product[]> {
  return apiFetch<Product[]>('/admin/products');
}

export function createAdminProduct(payload: {
  name: string;
  description: string;
  basePrice: number;
  categoryId: number;
  images: string[];
  variants: Array<{
    sku: string;
    name: string;
    price: number;
    stock: number;
  }>;
}): Promise<Product> {
  return apiFetch<Product>('/admin/products', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAdminProductStatus(
  productId: number,
  isActive: boolean,
): Promise<Product> {
  return apiFetch<Product>(`/admin/products/${productId}`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
}

export function updateAdminVariantStock(variantId: number, stock: number) {
  return apiFetch(`/admin/variants/${variantId}/stock`, {
    method: 'PATCH',
    body: JSON.stringify({ stock }),
  });
}
