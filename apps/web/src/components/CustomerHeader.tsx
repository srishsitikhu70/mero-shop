'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Ticket,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { BrandLogo } from '@/components/BrandLogo';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { getRoleHomePath } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { useCartStore } from '@/store/cart';

function getInitials(name?: string | null, email?: string | null): string {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function CustomerHeader() {
  const pathname = usePathname();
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

  const navItems = [
    { href: '/products', label: 'Shop', active: pathname?.startsWith('/products') },
    { href: '/contact', label: 'Contact', active: pathname === '/contact' },
    ...(user
      ? [
          { href: '/orders', label: 'Orders', active: pathname?.startsWith('/orders') },
          { href: '/vouchers', label: 'Vouchers', active: pathname?.startsWith('/vouchers') },
          { href: '/account', label: 'Account', active: pathname?.startsWith('/account') },
        ]
      : []),
    ...(user?.role === 'ADMIN'
      ? [{ href: '/admin', label: 'Admin', active: pathname?.startsWith('/admin') }]
      : []),
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800 bg-zinc-950 text-zinc-100">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center whitespace-nowrap transition-opacity hover:opacity-85"
          >
            <BrandLogo size="md" inverted />
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-6 sm:flex">
            {navItems.map(({ href, label, active }) => (
              <Link
                key={href}
                href={href}
                className={cn(
                  'py-1 text-sm font-medium transition-colors',
                  active
                    ? 'border-b-2 border-white text-white'
                    : 'text-zinc-400 hover:text-zinc-100',
                )}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <Link
            href="/cart"
            aria-label="Shopping cart"
            className={cn(
              'relative inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors',
              pathname === '/cart'
                ? 'bg-zinc-800 text-white'
                : 'text-zinc-300 hover:bg-zinc-900 hover:text-white',
            )}
          >
            <ShoppingCart className="h-4 w-4" />
            <span className="hidden md:inline">Cart</span>
            {cartCount > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[10px] font-semibold text-zinc-950">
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
              className="inline-flex h-9 items-center gap-2 rounded-lg px-2 text-sm font-medium text-zinc-200 transition-colors hover:bg-zinc-900 hover:text-white"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-800 text-xs font-semibold text-zinc-100">
                {user ? getInitials(user.name, user.email) : <User className="h-3.5 w-3.5" />}
              </span>
              <span className="hidden max-w-28 truncate sm:inline">
                {user ? user.name || user.email : 'Account'}
              </span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 text-zinc-400 transition-transform',
                  menuOpen && 'rotate-180',
                )}
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="animate-menu-in absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 py-1.5 shadow-xl"
              >
                {user ? (
                  <>
                    <div className="border-b border-zinc-800 px-3.5 py-2.5">
                      <p className="truncate text-sm font-medium text-zinc-100">
                        {user.name || user.email}
                      </p>
                      <p className="truncate text-xs text-zinc-400">{user.email}</p>
                    </div>

                    <Link
                      href="/account"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-200 transition-colors hover:bg-zinc-900"
                    >
                      <User className="h-4 w-4 text-zinc-500" />
                      Profile
                    </Link>

                    <Link
                      href="/orders"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-200 transition-colors hover:bg-zinc-900"
                    >
                      <ShoppingBag className="h-4 w-4 text-zinc-500" />
                      My Orders
                    </Link>

                    <Link
                      href="/vouchers"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-200 transition-colors hover:bg-zinc-900"
                    >
                      <Ticket className="h-4 w-4 text-zinc-500" />
                      My Vouchers
                    </Link>

                    {user.role !== 'CUSTOMER' && (
                      <Link
                        href={getRoleHomePath(user.role)}
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-200 transition-colors hover:bg-zinc-900"
                      >
                        <ShieldCheck className="h-4 w-4 text-zinc-500" />
                        {user.role === 'ADMIN' ? 'Admin Portal' : 'Staff Portal'}
                      </Link>
                    )}

                    <div className="my-1.5 border-t border-zinc-800" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        void logout();
                      }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-red-400 transition-colors hover:bg-zinc-900"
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
                      className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-200 transition-colors hover:bg-zinc-900"
                    >
                      <LogIn className="h-4 w-4 text-zinc-500" />
                      Login
                    </Link>
                    <Link
                      href="/register"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-200 transition-colors hover:bg-zinc-900"
                    >
                      <UserPlus className="h-4 w-4 text-zinc-500" />
                      Create account
                    </Link>
                  </>
                )}

                <div className="my-1.5 border-t border-zinc-800" />
                <div className="px-3 py-1.5">
                  <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                    Theme
                  </p>
                  <ThemeSwitcher scope="storefront" variant="dark" />
                </div>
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
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-200 transition-colors hover:bg-zinc-900 sm:hidden"
          >
            {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileNavOpen && (
        <nav
          aria-label="Mobile navigation"
          className="animate-menu-in border-t border-zinc-800 bg-zinc-950 px-4 pb-4 pt-3 sm:hidden"
        >
          <div className="flex flex-col gap-1 text-sm font-medium">
            {navItems.map(({ href, label, active }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileNavOpen(false)}
                className={cn(
                  'rounded-lg px-3 py-2.5 transition-colors',
                  active
                    ? 'bg-zinc-900 text-white'
                    : 'text-zinc-300 hover:bg-zinc-900 hover:text-white',
                )}
              >
                {label}
              </Link>
            ))}
          </div>

          <div className="mt-3 space-y-1.5 border-t border-zinc-800 px-3 pt-3">
            <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              Theme
            </span>
            <ThemeSwitcher scope="storefront" variant="dark" />
          </div>
        </nav>
      )}
    </header>
  );
}
