import { api } from '@/lib/api';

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

export type PaymentMethodOption = 'COD' | 'PAYBRIDGE';

export interface Order {
  id: number;
  orderNumber: string;
  userId: number | null;
  paymentMethod: PaymentMethodOption;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  subtotal: string | number;
  shippingFee: string | number;
  total: string | number;
  shippingAddress: ShippingAddressJson;
  deliveryNotes: string | null;
  paymentSessionId?: string | null;
  checkoutUrl?: string;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
}

export async function checkoutOrder(payload: {
  addressId?: number;
  shippingAddress?: ShippingAddressJson;
  deliveryNotes?: string;
  paymentMethod: PaymentMethodOption;
  voucherCode?: string;
}): Promise<Order> {
  const { data } = await api.post<Order>('/orders/checkout', payload);
  return data;
}

export async function guestCheckoutOrder(payload: {
  items: Array<{ variantId: number; quantity: number }>;
  shippingAddress: ShippingAddressJson;
  deliveryNotes?: string;
  paymentMethod: PaymentMethodOption;
}): Promise<Order> {
  const { data } = await api.post<Order>('/orders/guest-checkout', payload);
  return data;
}

export interface PayBridgeVerifyResponse {
  id: number;
  orderNumber: string;
  paymentMethod: PaymentMethodOption;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  total: string | number;
  isGuest: boolean;
}

export async function verifyPayBridgeOrder(payload: {
  orderId: number;
  sessionId?: string;
}): Promise<PayBridgeVerifyResponse> {
  const { data } = await api.post<PayBridgeVerifyResponse>('/orders/paybridge/verify', payload);
  return data;
}

export async function trackGuestOrder(orderNumber: string, phone: string): Promise<Order> {
  const { data } = await api.get<Order>('/orders/track', {
    params: { orderNumber: orderNumber.trim(), phone: phone.trim() },
  });
  return data;
}

export async function listMyOrders(): Promise<Order[]> {
  const { data } = await api.get<Order[]>('/orders');
  return data;
}

export async function getOrderById(id: number): Promise<Order> {
  const { data } = await api.get<Order>(`/orders/${id}`);
  return data;
}

export async function cancelOrder(id: number): Promise<Order> {
  const { data } = await api.post<Order>(`/orders/${id}/cancel`);
  return data;
}
