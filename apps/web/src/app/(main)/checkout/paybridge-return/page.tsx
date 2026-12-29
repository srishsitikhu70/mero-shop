'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { formatCurrency } from '@/lib/currency';
import { verifyPayBridgeOrder } from '@/lib/orders';
import { useCartStore } from '@/store/cart';

export default function PayBridgeReturnPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex max-w-xl flex-col items-center px-6 py-16 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
          <p className="mt-4 text-sm text-zinc-600">Verifying your PayBridge payment...</p>
        </div>
      }
    >
      <PayBridgeReturnContent />
    </Suspense>
  );
}

function PayBridgeReturnContent() {
  const searchParams = useSearchParams();
  const rawOrderId = searchParams.get('orderId');
  const orderId = rawOrderId ? Number(rawOrderId) : NaN;
  const sessionId =
    searchParams.get('session_id') ?? searchParams.get('sessionId') ?? undefined;

  const isValidOrderId = Number.isInteger(orderId) && orderId > 0;

  const clearLocalCart = useCartStore((s) => s.clearLocalCart);

  const {
    data: order,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['paybridge-verify', orderId, sessionId ?? null],
    queryFn: () => verifyPayBridgeOrder({ orderId, sessionId }),
    enabled: isValidOrderId,
    retry: false,
  });

  useEffect(() => {
    if (order?.paymentStatus === 'PAID') {
      clearLocalCart();
    }
  }, [order?.paymentStatus, clearLocalCart]);

  if (!isValidOrderId) {
    return (
      <div className="mx-auto max-w-xl px-6 py-16">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
          <XCircle className="mx-auto h-10 w-10 text-red-600" />
          <h1 className="mt-4 text-xl font-bold text-zinc-900">Invalid Return Link</h1>
          <p className="mt-2 text-sm text-zinc-600">
            Missing a valid order reference in the PayBridge callback URL.
          </p>
          <Link href="/products" className={buttonVariants({ className: 'mt-6' })}>
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center px-6 py-16 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        <h1 className="mt-4 text-xl font-semibold text-zinc-900">
          Verifying Payment with PayBridge
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          Please wait while we confirm your transaction...
        </p>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-xl px-6 py-16">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
          <XCircle className="mx-auto h-10 w-10 text-red-600" />
          <h1 className="mt-4 text-xl font-bold text-zinc-900">
            Payment Verification Failed
          </h1>
          <p className="mt-2 text-sm text-red-700">
            {error instanceof Error
              ? error.message
              : 'Could not confirm your PayBridge payment.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/checkout" className={buttonVariants({ variant: 'outline' })}>
              Back to Checkout
            </Link>
            <Link href="/products" className={buttonVariants()}>
              Browse Products
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl px-6 py-16">
      <div className="rounded-2xl border border-emerald-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3 text-emerald-700">
          <CheckCircle2 className="h-8 w-8 shrink-0" />
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">Payment Confirmed</h1>
            <p className="text-sm text-zinc-600">
              Order <strong className="text-zinc-900">{order.orderNumber}</strong> is paid
              and confirmed.
            </p>
          </div>
        </div>

        <div className="mt-6 space-y-2 rounded-xl bg-zinc-50 p-4 text-sm">
          <div className="flex justify-between">
            <span className="text-zinc-600">Payment Method</span>
            <span className="font-medium text-zinc-900">{order.paymentMethod}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-600">Payment Status</span>
            <span className="font-medium text-emerald-700">{order.paymentStatus}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-600">Order Status</span>
            <span className="font-medium text-zinc-900">{order.orderStatus}</span>
          </div>
          <div className="flex justify-between border-t border-zinc-200 pt-2 font-bold text-zinc-900">
            <span>Total Paid</span>
            <span>{formatCurrency(order.total)}</span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {!order.isGuest ? (
            <Link href={`/orders/${order.id}`} className={buttonVariants()}>
              View Order Details
            </Link>
          ) : null}
          <Link
            href="/products"
            className={buttonVariants({ variant: !order.isGuest ? 'outline' : 'default' })}
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
