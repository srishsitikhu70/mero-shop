'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Banknote, CheckCircle2, CreditCard } from 'lucide-react';
import { RoleGuard } from '@/components/RoleGuard';
import { formatPrice } from '@/lib/catalog';
import { getOrderById } from '@/lib/orders';

function OrderDetailContent() {
  const params = useParams<{ id: string }>();
  const orderId = Number(params.id);
  const validId = Number.isInteger(orderId) && orderId > 0;

  const orderQuery = useQuery({
    queryKey: ['orders', orderId],
    queryFn: () => getOrderById(orderId),
    enabled: validId,
  });

  const order = orderQuery.data ?? null;
  const loading = validId && orderQuery.isLoading;
  const error =
    orderQuery.error instanceof Error
      ? orderQuery.error.message
      : orderQuery.error
        ? 'Order not found'
        : null;

  return (
    <div className="bg-zinc-50">
      <main className="mx-auto max-w-4xl px-6 py-8">
        {loading ? (
          <p className="text-sm text-zinc-500">Loading order confirmation...</p>
        ) : error || !order ? (
          <div className="rounded-2xl border border-red-200 bg-white p-8 text-center">
            <p className="text-base font-medium text-zinc-900">{error ?? 'Order not found'}</p>
          </div>
        ) : (
          <div className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-8">
            <div className="flex items-start gap-3 border-b border-zinc-100 pb-6">
              <CheckCircle2 className="mt-0.5 h-7 w-7 text-emerald-600" />
              <div>
                <h1 className="text-2xl font-bold text-zinc-900">
                  Order {order.orderNumber}
                </h1>
                <p className="mt-1 text-sm text-zinc-600">
                  Status: <span className="font-semibold text-zinc-900">{order.orderStatus}</span>{' '}
                  · Payment:{' '}
                  <span className="font-semibold text-zinc-900">
                    {order.paymentMethod} ({order.paymentStatus})
                  </span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Shipping To
                </h2>
                <p className="mt-2 text-sm font-medium text-zinc-900">
                  {order.shippingAddress.fullName}
                </p>
                <p className="text-sm text-zinc-600">{order.shippingAddress.phone}</p>
                <p className="text-sm text-zinc-600">
                  {order.shippingAddress.street}, {order.shippingAddress.city},{' '}
                  {order.shippingAddress.state} {order.shippingAddress.postalCode}
                </p>
                {order.deliveryNotes && (
                  <p className="mt-2 text-xs text-zinc-500">Notes: {order.deliveryNotes}</p>
                )}
              </div>

              {order.paymentMethod === 'PAYBRIDGE' ? (
                <div className="rounded-xl bg-indigo-50/50 p-4 text-sm text-zinc-700">
                  <div className="flex items-center gap-2 font-semibold text-indigo-800">
                    <CreditCard className="h-4 w-4" />
                    PayBridge Online Payment
                  </div>
                  <p className="mt-1 text-xs text-zinc-600">
                    {order.paymentStatus === 'PAID'
                      ? `Paid ${formatPrice(order.total)} online via PayBridge.`
                      : `Online payment via PayBridge (${order.paymentStatus}).`}
                  </p>
                </div>
              ) : (
                <div className="rounded-xl bg-emerald-50/50 p-4 text-sm text-zinc-700">
                  <div className="flex items-center gap-2 font-semibold text-emerald-800">
                    <Banknote className="h-4 w-4" />
                    Cash on Delivery
                  </div>
                  <p className="mt-1 text-xs text-zinc-600">
                    {order.paymentStatus === 'PAID'
                      ? `Paid ${formatPrice(order.total)} in cash on delivery.`
                      : `Please have ${formatPrice(order.total)} ready when your package is delivered.`}
                  </p>
                </div>
              )}
            </div>

            <div className="border-t border-zinc-100 pt-6">
              <h2 className="text-sm font-semibold text-zinc-900">Items</h2>
              <ul className="mt-3 divide-y divide-zinc-100 text-sm">
                {order.items.map((item) => (
                  <li key={item.id} className="flex justify-between py-2.5">
                    <span>
                      {item.quantity} × {item.productName} ({item.variantName})
                    </span>
                    <span className="font-medium text-zinc-900">
                      {formatPrice(Number(item.unitPrice) * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex justify-between border-t border-zinc-100 pt-4 text-base font-bold text-zinc-900">
                <span>Total</span>
                <span>{formatPrice(order.total)}</span>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <Link
                href="/orders"
                className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                All Orders
              </Link>
              <Link
                href="/products"
                className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function OrderDetailPage() {
  return (
    <RoleGuard allowedRoles={['CUSTOMER', 'STAFF', 'ADMIN']}>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-zinc-50 text-sm text-zinc-500">
            Loading order...
          </div>
        }
      >
        <OrderDetailContent />
      </Suspense>
    </RoleGuard>
  );
}
