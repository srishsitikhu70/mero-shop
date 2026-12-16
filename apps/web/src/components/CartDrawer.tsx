'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatPrice } from '@/lib/catalog';
import { useCartStore } from '@/store/cart';

export function CartDrawer() {
  const { items, drawerOpen, error, closeDrawer, updateQuantity, removeItem, clearError } =
    useCartStore();

  if (!drawerOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-zinc-900" />
            <h2 className="text-lg font-semibold text-zinc-900">Your Cart</h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mx-6 mt-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            <span>{error}</span>
            <button type="button" onClick={clearError} className="font-semibold underline">
              Dismiss
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="h-10 w-10 text-zinc-300" />
              <p className="mt-3 text-sm font-medium text-zinc-900">Your cart is empty</p>
              <Link
                href="/products"
                onClick={closeDrawer}
                className="mt-4 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
              >
                Browse products
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {items.map((item) => (
                <li key={item.variantId} className="flex gap-4 py-4">
                  <Image
                    src={
                      item.image ??
                      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&q=80'
                    }
                    alt={item.productName}
                    width={80}
                    height={80}
                    className="h-20 w-20 shrink-0 rounded-xl border border-zinc-200 object-cover"
                  />
                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <Link
                        href={`/products/${item.productSlug}`}
                        onClick={closeDrawer}
                        className="text-sm font-semibold text-zinc-900 hover:underline"
                      >
                        {item.productName}
                      </Link>
                      <p className="text-xs text-zinc-500">
                        {item.variantName} · {formatPrice(item.price)}
                      </p>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-lg border border-zinc-200">
                        <button
                          type="button"
                          onClick={() => void updateQuantity(item.variantId, item.quantity - 1)}
                          className="p-1.5 text-zinc-600 hover:text-zinc-900"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center text-xs font-semibold text-zinc-900">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.stock}
                          onClick={() => void updateQuantity(item.variantId, item.quantity + 1)}
                          className="p-1.5 text-zinc-600 hover:text-zinc-900 disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => void removeItem(item.variantId)}
                        className="text-zinc-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-zinc-200 p-6">
            <div className="flex items-center justify-between text-base font-semibold text-zinc-900">
              <span>Subtotal</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              Cash on Delivery available at checkout.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Link
                href="/cart"
                onClick={closeDrawer}
                className="rounded-xl border border-zinc-300 px-4 py-2.5 text-center text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
              >
                View Cart
              </Link>
              <Link
                href="/checkout"
                onClick={closeDrawer}
                className="rounded-xl bg-zinc-900 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-zinc-800"
              >
                COD Checkout
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
