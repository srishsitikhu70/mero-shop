'use client';

import Link from 'next/link';
import { LogIn, LogOut, Package, ShieldCheck, ShoppingBag, Store, User, UserPlus } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getRoleHomePath } from '@/lib/auth';
import { useCartStore } from '@/store/cart';

export function CustomerHeader() {
  const { user, logout } = useAuth();
  const items = useCartStore((s) => s.items);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xl font-bold tracking-tight text-zinc-900"
          >
            <Store className="h-5 w-5" />
            Mero Shop
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-zinc-600 sm:flex">
            <Link href="/products" className="inline-flex items-center gap-1.5 hover:text-zinc-900">
              <Package className="h-4 w-4" />
              Shop
            </Link>
            <Link href="/contact" className="hover:text-zinc-900">
              Contact
            </Link>
            {user && (
              <>
                <Link href="/orders" className="hover:text-zinc-900">
                  Orders
                </Link>
                <Link href="/account" className="hover:text-zinc-900">
                  Account
                </Link>
              </>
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
          <ThemeSwitcher scope="storefront" />
          <Button type="button" variant="outline" size="sm" onClick={openDrawer}>
            <ShoppingBag className="h-4 w-4" />
            <span>Cart</span>
            {cartCount > 0 && <Badge variant="default">{cartCount}</Badge>}
          </Button>

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href={getRoleHomePath(user.role)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-zinc-100 px-3 text-xs font-medium text-zinc-900 hover:bg-zinc-200"
              >
                <User className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{user.name ?? user.email}</span>
              </Link>
              <Button type="button" variant="outline" size="sm" onClick={() => void logout()}>
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign in
              </Link>
              <Link
                href="/register"
                className="hidden h-8 items-center gap-1.5 rounded-md bg-zinc-900 px-3 text-xs font-medium text-white hover:bg-zinc-800 sm:inline-flex"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Register
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
