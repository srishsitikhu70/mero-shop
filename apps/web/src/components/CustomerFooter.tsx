'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { BrandLogo } from '@/components/BrandLogo';

const emptySubscribe = () => () => {};

export function CustomerFooter() {
  const year = useSyncExternalStore(
    emptySubscribe,
    () => new Date().getFullYear(),
    () => 2026,
  );
  return (
    <footer className="mt-auto border-t border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-8 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link href="/" className="inline-flex items-center">
            <BrandLogo size="sm" />
          </Link>
          <p className="text-xs text-zinc-500">
            Cash on Delivery &amp; PayBridge storefront. Prices shown in Nepalese Rupees (Rs.).
          </p>
        </div>

        <nav className="flex flex-wrap items-center gap-5 text-sm text-zinc-600">
          <Link href="/products" className="hover:text-zinc-900">
            Catalog
          </Link>
          <Link href="/cart" className="hover:text-zinc-900">
            Cart
          </Link>
          <Link href="/orders" className="hover:text-zinc-900">
            Orders
          </Link>
          <Link href="/account" className="hover:text-zinc-900">
            Account
          </Link>
          <Link href="/contact" className="hover:text-zinc-900">
            Contact
          </Link>
        </nav>

        <p className="text-xs text-zinc-400">
          &copy; {year} Mero Shop. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
