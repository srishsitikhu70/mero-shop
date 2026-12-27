'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
    { href: '/products', label: 'Shop', icon: Package, active: pathname?.startsWith('/products') },
    { href: '/contact', label: 'Contact', active: pathname === '/contact' },
    ...(user
      ? [
        { href: '/orders', label: 'Orders', active: pathname?.startsWith('/orders') },
        { href: '/account', label: 'Account', active: pathname?.startsWith('/account') },
      ]
      : []),
    ...(user?.role === 'ADMIN'
      ? [{ href: '/admin', label: 'Admin', icon: ShieldCheck, active: pathname?.startsWith('/admin') }]
      : []),
  ];

  return (
    <header className="sticky top-0 z-30 bg-zinc-950/90 text-zinc-100 backdrop-blur-xl">


      {/* Main header bar */}
      <div className="relative border-b border-zinc-800/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <Link
            href="/"
            className="inline-flex shrink-0 items-center whitespace-nowrap transition-opacity hover:opacity-90"
          >
            <BrandLogo size="md" inverted />
          </Link>

          {/* Centered floating pill navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 rounded-full border border-zinc-800/90 bg-zinc-900/75 p-1 shadow-inner sm:flex"
          >
            {navItems.map(({ href, label, icon: Icon, active }) => (
              <Link
                key={href}
                href={href}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all',
                  active
                    ? 'bg-emerald-500 font-semibold text-zinc-950 shadow-sm shadow-emerald-500/25'
                    : 'text-zinc-300 hover:bg-zinc-800/80 hover:text-white',
                )}
              >
                {Icon && <Icon className="h-3.5 w-3.5" />}
                {label}
              </Link>
            ))}
          </nav>

          {/* Right actions */}
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden rounded-full border border-zinc-800 bg-zinc-900/75 p-0.5 sm:block">
              <ThemeSwitcher scope="storefront" />
            </div>

            <Link
              href="/cart"
              aria-label="Shopping cart"
              className={cn(
                'relative inline-flex h-9 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-all',
                pathname === '/cart'
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-zinc-800 bg-zinc-900/80 text-zinc-100 hover:border-emerald-500/40 hover:bg-zinc-800',
              )}
            >
              <ShoppingCart className="h-4 w-4" />
              <span className="hidden md:inline">Cart</span>
              {cartCount > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-1 font-mono text-[10px] font-bold text-zinc-950">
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
                className="inline-flex h-9 items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/80 pl-1.5 pr-2.5 text-xs font-medium text-zinc-100 transition-all hover:border-emerald-500/40 hover:bg-zinc-800"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/15 font-mono text-[10px] font-bold text-emerald-300 ring-1 ring-emerald-500/30">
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
                  className="absolute right-0 mt-2.5 w-60 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 py-1.5 shadow-2xl shadow-black/50"
                >
                  {user ? (
                    <>
                      <div className="border-b border-zinc-800/80 px-3.5 py-2.5">
                        <p className="truncate text-xs font-semibold text-zinc-100">
                          {user.name || user.email}
                        </p>
                        <p className="truncate text-[11px] text-zinc-400">{user.email}</p>
                      </div>

                      <Link
                        href="/account"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-200 transition-colors hover:bg-zinc-900 hover:text-emerald-400"
                      >
                        <User className="h-4 w-4 text-zinc-500" />
                        Profile
                      </Link>

                      <Link
                        href="/orders"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-200 transition-colors hover:bg-zinc-900 hover:text-emerald-400"
                      >
                        <ShoppingBag className="h-4 w-4 text-zinc-500" />
                        My Orders
                      </Link>

                      {user.role !== 'CUSTOMER' && (
                        <Link
                          href={getRoleHomePath(user.role)}
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-200 transition-colors hover:bg-zinc-900 hover:text-emerald-400"
                        >
                          <ShieldCheck className="h-4 w-4 text-zinc-500" />
                          {user.role === 'ADMIN' ? 'Admin Portal' : 'Staff Portal'}
                        </Link>
                      )}

                      <div className="my-1.5 border-t border-zinc-800/80" />

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          void logout();
                        }}
                        className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-red-400 transition-colors hover:bg-red-950/40"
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
                        className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-200 transition-colors hover:bg-zinc-900 hover:text-emerald-400"
                      >
                        <LogIn className="h-4 w-4 text-zinc-500" />
                        Login
                      </Link>
                      <Link
                        href="/register"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-zinc-200 transition-colors hover:bg-zinc-900 hover:text-emerald-400"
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
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900/80 text-zinc-100 transition-colors hover:border-emerald-500/40 hover:bg-zinc-800 sm:hidden"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Bottom emerald accent hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-emerald-400/70 to-transparent"
        />
      </div>

      {/* Mobile navigation drawer */}
      {mobileNavOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-b border-zinc-800 bg-zinc-950 px-4 pb-4 pt-3 sm:hidden"
        >
          <div className="flex flex-col gap-1 text-sm font-medium">
            {navItems.map(({ href, label, icon: Icon, active }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileNavOpen(false)}
                className={cn(
                  'flex items-center gap-2.5 rounded-xl px-3 py-2.5 transition-colors',
                  active
                    ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                    : 'text-zinc-200 hover:bg-zinc-900',
                )}
              >
                {Icon && <Icon className="h-4 w-4 opacity-80" />}
                {label}
              </Link>
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-zinc-800 pt-3">
            <span className="px-3 text-xs font-medium text-zinc-400">Theme</span>
            <ThemeSwitcher scope="storefront" />
          </div>
        </nav>
      )}
    </header>
  );
}
