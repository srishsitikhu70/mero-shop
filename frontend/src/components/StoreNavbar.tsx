'use client';

import Link from 'next/link';
import { Package, ShieldCheck, ShoppingBag, User } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { getRoleHomePath } from '@/lib/auth';

export function StoreNavbar({
  cartCount = 0,
  onOpenCart,
}: {
  cartCount?: number;
  onOpenCart?: () => void;
}) {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-8">
          <Link href="/" className="text-xl font-bold tracking-tight text-zinc-900">
            X-Commerce
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-zinc-600 sm:flex">
            <Link href="/products" className="hover:text-zinc-900">
              Shop
            </Link>
            {user && (
              <Link href="/account" className="hover:text-zinc-900">
                Account
              </Link>
            )}
            {user?.role === 'ADMIN' && (
              <Link href="/admin" className="inline-flex items-center gap-1 hover:text-zinc-900">
                <ShieldCheck className="h-4 w-4" />
                Admin
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {onOpenCart ? (
            <button
              type="button"
              onClick={onOpenCart}
              className="relative inline-flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Cart</span>
              {cartCount > 0 && (
                <span className="rounded-full bg-zinc-900 px-1.5 py-0.5 text-xs font-semibold text-white">
                  {cartCount}
                </span>
              )}
            </button>
          ) : (
            <Link
              href="/products"
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
            >
              <Package className="h-4 w-4" />
              <span>Catalog</span>
            </Link>
          )}

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href={getRoleHomePath(user.role)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-200"
              >
                <User className="h-4 w-4" />
                <span className="hidden sm:inline">{user.name ?? user.email}</span>
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                className="rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-50"
              >
                Sign out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-lg border border-zinc-200 px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="hidden rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800 sm:inline-block"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
