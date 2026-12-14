import { apiFetch } from '@/lib/auth';

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED';

export interface OrderItem {
  id: number;
  orderId: number;
  variantId: number;
  productName: string;
  variantName: string;
  sku: string;
  unitPrice: string | number;
  quantity: number;
}

export interface ShippingAddressJson {
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
}

export interface Order {
  id: number;
  orderNumber: string;
  userId: number;
  paymentMethod: 'COD';
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  subtotal: string | number;
  shippingFee: string | number;
  total: string | number;
  shippingAddress: ShippingAddressJson;
  deliveryNotes: string | null;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
}

export function checkoutOrder(payload: {
  addressId?: number;
  shippingAddress?: ShippingAddressJson;
  deliveryNotes?: string;
  paymentMethod: 'COD';
}): Promise<Order> {
  return apiFetch<Order>('/orders/checkout', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function listMyOrders(): Promise<Order[]> {
  return apiFetch<Order[]>('/orders');
}

export function getOrderById(id: number): Promise<Order> {
  return apiFetch<Order>(`/orders/${id}`);
}

export function cancelOrder(id: number): Promise<Order> {
  return apiFetch<Order>(`/orders/${id}/cancel`, {
    method: 'POST',
  });
}
