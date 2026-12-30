'use client';

import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Package, Search } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { OrderListSkeleton } from '@/components/ui/skeleton';
import { formatCurrency } from '@/lib/currency';
import { cancelOrder, listMyOrders, trackGuestOrder, type Order } from '@/lib/orders';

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

function GuestOrderTracker() {
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<Order | null>(null);

  async function handleTrack(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setOrder(null);
    if (!orderNumber.trim() || !phone.trim()) {
      setError('Enter both your order number and phone number.');
      return;
    }
    setBusy(true);
    try {
      const found = await trackGuestOrder(orderNumber, phone);
      setOrder(found);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to find that order.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-zinc-50">
      <main className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Track Your Order</h1>
        <p className="mt-1.5 text-sm text-zinc-600">
          Ordered as a guest? Enter your order number and phone number to check status.{' '}
          <Link href="/login" className="font-medium text-zinc-900 hover:underline">
            Sign in
          </Link>{' '}
          to view your full order history.
        </p>

        <form
          onSubmit={(e) => void handleTrack(e)}
          className="mt-6 grid grid-cols-1 gap-4 rounded-2xl border border-zinc-200 bg-white p-6 sm:grid-cols-3 sm:items-end"
        >
          <div className="space-y-1.5">
            <Label htmlFor="track-order-number">Order Number</Label>
            <Input
              id="track-order-number"
              placeholder="XC-..."
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="track-phone">Phone Number</Label>
            <Input
              id="track-phone"
              placeholder="98XXXXXXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <Button type="submit" loading={busy} className="w-full">
            <Search className="h-4 w-4" />
            Track Order
          </Button>
        </form>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {order && (
          <div className="animate-page-in mt-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 pb-4">
              <div>
                <p className="text-base font-semibold text-zinc-900">{order.orderNumber}</p>
                <p className="text-xs text-zinc-500">
                  Placed on {new Date(order.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-800">
                  {order.orderStatus}
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                  {order.paymentMethod} · {order.paymentStatus}
                </span>
              </div>
            </div>

            <ul className="mt-4 divide-y divide-zinc-100 text-sm">
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-4 py-2.5">
                  <span className="text-zinc-700">
                    {item.quantity} × {item.productName} ({item.variantName})
                  </span>
                  <span className="shrink-0 whitespace-nowrap font-medium text-zinc-900">
                    {formatCurrency(Number(item.unitPrice) * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex justify-between border-t border-zinc-100 pt-3 text-base font-bold text-zinc-900">
              <span>Total</span>
              <span>{formatCurrency(order.total)}</span>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function OrdersPage() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-8">
        <OrderListSkeleton count={2} />
      </div>
    );
  }
  return user ? <OrdersContent /> : <GuestOrderTracker />;
}
