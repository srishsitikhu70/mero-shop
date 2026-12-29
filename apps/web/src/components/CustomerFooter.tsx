'use client';

import Link from 'next/link';
import { type FormEvent, useEffect, useState, useSyncExternalStore } from 'react';
import { ArrowUp, CheckCircle2 } from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { useStoreSettings } from '@/components/StoreSettingsProvider';

const emptySubscribe = () => () => {};

const FOOTER_COLUMNS = [
  {
    heading: 'Shop',
    links: [
      { label: 'All Products', href: '/products' },
      { label: 'Shopping Cart', href: '/cart' },
      { label: 'Checkout', href: '/checkout' },
    ],
  },
  {
    heading: 'Account',
    links: [
      { label: 'My Orders', href: '/orders' },
      { label: 'Profile Settings', href: '/account' },
      { label: 'Sign In', href: '/login' },
    ],
  },
  {
    heading: 'Support',
    links: [
      { label: 'Contact Us', href: '/contact' },
      { label: 'Create Account', href: '/register' },
      { label: 'Home', href: '/' },
    ],
  },
] as const;

export function CustomerFooter() {
  const { storeName, storeDescription } = useStoreSettings();
  const year = useSyncExternalStore(
    emptySubscribe,
    () => new Date().getFullYear(),
    () => 2026,
  );
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 300);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleSubscribe = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail('');
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="mt-auto border-t border-zinc-800 bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <Link href="/" className="inline-flex items-center">
              <BrandLogo size="md" inverted />
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-zinc-400">
              {storeDescription}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-6 lg:col-span-5">
            {FOOTER_COLUMNS.map((column) => (
              <div key={column.heading} className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
                  {column.heading}
                </h3>
                <ul className="space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-sm text-zinc-300 transition-colors hover:text-white"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="lg:col-span-3">
            <h3 className="text-sm font-semibold text-zinc-100">Newsletter</h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              Updates on new arrivals and offers.
            </p>

            {subscribed ? (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-zinc-200">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>Subscribed.</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="mt-3 space-y-2">
                <label htmlFor="footer-alert-email" className="sr-only">
                  Email address
                </label>
                <input
                  id="footer-alert-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="w-full rounded-lg border border-zinc-700 !bg-zinc-900 px-3 py-2 text-xs !text-zinc-100 placeholder:!text-zinc-500 focus:border-zinc-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg !bg-zinc-100 px-3 py-2 text-xs font-semibold !text-zinc-950 transition-colors hover:!bg-white"
                >
                  Subscribe
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-zinc-800 pt-6 text-xs text-zinc-500 sm:flex-row sm:items-center">
          <p>&copy; {year} {storeName}. All rights reserved.</p>
          <p>Nepal &middot; Prices in Rs.</p>
        </div>
      </div>

      {showBackToTop && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Back to top"
          className="fixed bottom-6 right-6 z-40 inline-flex h-10 w-10 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 text-zinc-100 shadow-md transition-colors hover:bg-zinc-800"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}
    </footer>
  );
}
