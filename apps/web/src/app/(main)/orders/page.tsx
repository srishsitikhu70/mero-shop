'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Package } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { OrderListSkeleton } from '@/components/ui/skeleton';
import { RoleGuard } from '@/components/RoleGuard';
import { formatCurrency } from '@/lib/currency';
import { cancelOrder, listMyOrders, type Order } from '@/lib/orders';

function OrdersContent() {
  const queryClient = useQueryClient();
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const ordersQuery = useQuery({
    queryKey: ['orders', 'mine'],
    queryFn: listMyOrders,
  });

  const orders = ordersQuery.data ?? [];
  const loading = ordersQuery.isLoading;
  const error =
    mutationError ??
    (ordersQuery.error instanceof Error
      ? ordersQuery.error.message
      : ordersQuery.error
        ? 'Failed to load orders'
        : null);

  async function handleConfirmCancel() {
    if (!cancellingOrder) return;
    setMutationError(null);
    setCancelling(true);
    try {
      const updated = await cancelOrder(cancellingOrder.id);
      queryClient.setQueryData<Order[]>(['orders', 'mine'], (prev) =>
        prev ? prev.map((o) => (o.id === updated.id ? updated : o)) : [updated],
      );
      await queryClient.invalidateQueries({ queryKey: ['orders', updated.id] });
      setCancellingOrder(null);
    } catch (err) {
      setMutationError(err instanceof Error ? err.message : 'Unable to cancel order');
      setCancellingOrder(null);
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="bg-zinc-50">
      <main className="mx-auto max-w-5xl px-6 py-8">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">My Orders</h1>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <OrderListSkeleton count={3} />
        ) : orders.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-12 text-center">
            <Package className="mx-auto h-10 w-10 text-zinc-300" />
            <p className="mt-3 text-base font-medium text-zinc-900">No orders placed yet</p>
            <Link
              href="/products"
              className="mt-4 inline-block rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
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
                      {order.paymentMethod === 'PAYBRIDGE' ? 'PayBridge' : 'COD'}: {order.paymentStatus}
                    </span>
                    <span className="text-sm font-bold text-zinc-900">
                      {formatCurrency(order.total)}
                    </span>
                  </div>
                </div>

                <ul className="mt-3 space-y-1 text-sm text-zinc-600">
                  {order.items.map((item) => (
                    <li key={item.id}>
                      {item.quantity} × {item.productName} ({item.variantName}) —{' '}
                      {formatCurrency(item.unitPrice)}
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
                      disabled={cancelling && cancellingOrder?.id === order.id}
                      onClick={() => setCancellingOrder(order)}
                      className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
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

      <ConfirmDialog
        open={cancellingOrder !== null}
        onOpenChange={(open) => {
          if (!open) setCancellingOrder(null);
        }}
        title="Cancel Order"
        description={
          <>
            Are you sure you want to cancel order{' '}
            <span className="font-semibold text-zinc-900">{cancellingOrder?.orderNumber}</span>?
            Reserved stock will be released.
          </>
        }
        confirmLabel="Cancel Order"
        loadingLabel="Cancelling..."
        loading={cancelling}
        onConfirm={handleConfirmCancel}
      />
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
