'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Banknote, ShoppingBag, Trash2 } from 'lucide-react';
import { QuantityStepper } from '@/components/QuantityStepper';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/currency';
import { useCartStore } from '@/store/cart';

export default function CartPage() {
  const { items, error, updateQuantity, removeItem, clearError } = useCartStore();

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shippingFee = subtotal >= 100 || subtotal === 0 ? 0 : 5;
  const estimatedTotal = subtotal + shippingFee;

  return (
    <div className="bg-zinc-50">

      <main className="mx-auto max-w-5xl px-6 py-8">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Shopping Cart</h1>

        {error && (
          <div className="mt-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{error}</span>
            <button type="button" onClick={clearError} className="font-medium underline">
              Dismiss
            </button>
          </div>
        )}

        {items.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-12 text-center">
            <ShoppingBag className="mx-auto h-12 w-12 text-zinc-300" />
            <p className="mt-4 text-base font-medium text-zinc-900">Your cart is empty</p>
            <Link
              href="/products"
              className="mt-5 inline-block rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Continue shopping
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              {items.map((item) => (
                <div
                  key={item.variantId}
                  className="flex items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-4"
                >
                  <Image
                    src={
                      item.image ??
                      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&q=80'
                    }
                    alt={item.productName}
                    width={96}
                    height={96}
                    className="h-24 w-24 shrink-0 rounded-xl border border-zinc-200 object-cover"
                  />
                  <div className="flex-1">
                    <Link
                      href={`/products/${item.productSlug}`}
                      className="text-base font-semibold text-zinc-900 hover:underline"
                    >
                      {item.productName}
                    </Link>
                    <p className="mt-0.5 text-sm text-zinc-500">
                      {item.variantName} · SKU: {item.sku}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-zinc-900">
                      {formatCurrency(item.price)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <QuantityStepper
                      value={item.quantity}
                      min={0}
                      max={item.stock}
                      onChange={(next) => void updateQuantity(item.variantId, next)}
                      size="md"
                    />

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => void removeItem(item.variantId)}
                      aria-label="Remove item"
                      className="text-zinc-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="h-fit rounded-2xl border border-zinc-200 bg-white p-6">
              <h2 className="text-lg font-semibold text-zinc-900">Order Summary</h2>
              <div className="mt-4 space-y-2 border-b border-zinc-100 pb-4 text-sm">
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>Shipping</span>
                  <span>{shippingFee === 0 ? 'Free' : formatCurrency(shippingFee)}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>Payment Options</span>
                  <span className="font-medium text-emerald-700">COD &amp; PayBridge</span>
                </div>
              </div>
              <div className="mt-4 flex justify-between text-base font-bold text-zinc-900">
                <span>Estimated Total</span>
                <span>{formatCurrency(estimatedTotal)}</span>
              </div>
              {subtotal > 0 && subtotal < 100 && (
                <p className="mt-2 text-xs text-zinc-500">
                  Add {formatCurrency(100 - subtotal)} more for free shipping.
                </p>
              )}
              <Link
                href="/checkout"
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                <Banknote className="h-4 w-4" />
                Proceed to Checkout
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
