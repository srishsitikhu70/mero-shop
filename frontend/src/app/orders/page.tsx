'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { RoleGuard } from '@/components/RoleGuard';
import { StoreNavbar } from '@/components/StoreNavbar';
import { formatPrice } from '@/lib/catalog';
import { cancelOrder, listMyOrders, type Order } from '@/lib/orders';

function OrdersContent() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listMyOrders()
      .then(setOrders)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load orders'))
      .finally(() => setLoading(false));
  }, []);

  async function handleCancel(orderId: number) {
    setError(null);
    try {
      const updated = await cancelOrder(orderId);
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel order');
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <StoreNavbar />
      <main className="mx-auto max-w-5xl px-6 py-8">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">My Orders</h1>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <p className="mt-6 text-sm text-zinc-500">Loading orders...</p>
        ) : orders.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-12 text-center">
            <Package className="mx-auto h-10 w-10 text-zinc-300" />
            <p className="mt-3 text-base font-medium text-zinc-900">No orders placed yet</p>
            <Link
              href="/products"
              className="mt-4 inline-block rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Start shopping
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {orders.map((order) => (
              <div
                key={order.id}
                className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 pb-4">
                  <div>
                    <Link
                      href={`/orders/${order.id}`}
                      className="text-base font-semibold text-zinc-900 hover:underline"
                    >
                      {order.orderNumber}
                    </Link>
                    <p className="text-xs text-zinc-500">
                      Placed on {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-800">
                      {order.orderStatus}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        order.paymentStatus === 'PAID'
                          ? 'bg-emerald-50 text-emerald-700'
                          : order.paymentStatus === 'FAILED'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      COD: {order.paymentStatus}
                    </span>
                    <span className="text-sm font-bold text-zinc-900">
                      {formatPrice(order.total)}
                    </span>
                  </div>
                </div>

                <ul className="mt-3 space-y-1 text-sm text-zinc-600">
                  {order.items.map((item) => (
                    <li key={item.id}>
                      {item.quantity} × {item.productName} ({item.variantName}) —{' '}
                      {formatPrice(item.unitPrice)}
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex items-center justify-between">
                  <Link
                    href={`/orders/${order.id}`}
                    className="text-sm font-medium text-zinc-900 hover:underline"
                  >
                    View details →
                  </Link>
                  {order.orderStatus === 'PENDING' && (
                    <button
                      type="button"
                      onClick={() => void handleCancel(order.id)}
                      className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                    >
                      Cancel order
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default function OrdersPage() {
  return (
    <RoleGuard allowedRoles={['CUSTOMER', 'STAFF', 'ADMIN']}>
      <OrdersContent />
    </RoleGuard>
  );
}
