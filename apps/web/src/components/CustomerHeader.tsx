'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  LogIn,
  LogOut,
  Menu,
  Package,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { BrandLogo } from '@/components/BrandLogo';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { getRoleHomePath } from '@/lib/auth';
import { useCartStore } from '@/store/cart';

export function CustomerHeader() {
  const { user, logout } = useAuth();
  const items = useCartStore((s) => s.items);
  const cartCount = items.length;

  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4">
        <div className="flex min-w-0 items-center gap-8">
          <Link href="/" className="inline-flex shrink-0 items-center whitespace-nowrap">
            <BrandLogo size="md" />
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-zinc-600 sm:flex dark:text-zinc-300">
            <Link href="/products" className="inline-flex items-center gap-1.5 hover:text-zinc-900 dark:hover:text-zinc-100">
              <Package className="h-4 w-4" />
              Shop
            </Link>
            <Link href="/contact" className="hover:text-zinc-900 dark:hover:text-zinc-100">
              Contact
            </Link>
            {user && (
              <>
                <Link href="/orders" className="hover:text-zinc-900 dark:hover:text-zinc-100">
                  Orders
                </Link>
                <Link href="/account" className="hover:text-zinc-900 dark:hover:text-zinc-100">
                  Account
                </Link>
              </>
            )}
            {user?.role === 'ADMIN' && (
              <Link href="/admin" className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100">
                <ShieldCheck className="h-4 w-4" />
                Admin
              </Link>
            )}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="hidden sm:block">
            <ThemeSwitcher scope="storefront" />
          </div>
          <Link
            href="/cart"
            aria-label="Shopping cart"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-300 bg-white text-zinc-900 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            <ShoppingCart className="h-4 w-4" />
            {cartCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-zinc-900 px-1 text-[10px] font-bold text-white dark:bg-zinc-100 dark:text-zinc-900">
                {cartCount}
              </span>
            )}
          </Link>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                setMenuOpen((prev) => !prev);
              }}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="Profile menu"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-2.5 text-xs font-medium text-zinc-900 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
            >
              <User className="h-4 w-4" />
              <span className="hidden max-w-28 truncate sm:inline">
                {user ? (user.name ?? user.email) : 'Account'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-56 overflow-hidden rounded-xl border border-zinc-200 bg-white py-1 shadow-lg dark:border-zinc-800 dark:bg-zinc-900"
              >
                {user ? (
                  <>
                    <div className="border-b border-zinc-100 px-3.5 py-2.5 dark:border-zinc-800">
                      <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {user.name ?? user.email}
                      </p>
                      <p className="truncate text-[11px] text-zinc-500">{user.email}</p>
                    </div>

                    <Link
                      href="/account"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-700 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      <User className="h-4 w-4 text-zinc-500" />
                      Profile
                    </Link>

                    <Link
                      href="/orders"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-700 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      <ShoppingBag className="h-4 w-4 text-zinc-500" />
                      My Orders
                    </Link>

                    {user.role !== 'CUSTOMER' && (
                      <Link
                        href={getRoleHomePath(user.role)}
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-700 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        <ShieldCheck className="h-4 w-4 text-zinc-500" />
                        {user.role === 'ADMIN' ? 'Admin Portal' : 'Staff Portal'}
                      </Link>
                    )}

                    <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        void logout();
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      <LogOut className="h-4 w-4" />
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/login"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-700 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      <LogIn className="h-4 w-4 text-zinc-500" />
                      Login
                    </Link>
                    <Link
                      href="/register"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-700 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800"
                    >
                      <UserPlus className="h-4 w-4 text-zinc-500" />
                      Create account
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setMobileNavOpen((prev) => !prev);
            }}
            aria-expanded={mobileNavOpen}
            aria-label="Toggle navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-300 bg-white text-zinc-900 transition-colors hover:bg-zinc-50 sm:hidden dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileNavOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-zinc-200 bg-white px-4 pb-4 pt-3 sm:hidden dark:border-zinc-800 dark:bg-zinc-950"
        >
          <div className="flex flex-col gap-1 text-sm font-medium text-zinc-700 dark:text-zinc-200">
            <Link
              href="/products"
              onClick={() => setMobileNavOpen(false)}
              className="flex items-center gap-2 rounded-lg px-3 py-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Package className="h-4 w-4 text-zinc-500" />
              Shop
            </Link>
            <Link
              href="/contact"
              onClick={() => setMobileNavOpen(false)}
              className="rounded-lg px-3 py-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Contact
            </Link>
            {user && (
              <>
                <Link
                  href="/orders"
                  onClick={() => setMobileNavOpen(false)}
                  className="rounded-lg px-3 py-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  Orders
                </Link>
                <Link
                  href="/account"
                  onClick={() => setMobileNavOpen(false)}
                  className="rounded-lg px-3 py-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  Account
                </Link>
              </>
            )}
            {user?.role === 'ADMIN' && (
              <Link
                href="/admin"
                onClick={() => setMobileNavOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <ShieldCheck className="h-4 w-4 text-zinc-500" />
                Admin
              </Link>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-3 dark:border-zinc-800">
            <span className="px-3 text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Theme
            </span>
            <ThemeSwitcher scope="storefront" />
          </div>
        </nav>
      )}
    </header>
  );
}
