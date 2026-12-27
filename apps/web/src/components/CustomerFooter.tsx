'use client';

import Link from 'next/link';
import { type FormEvent, useState, useSyncExternalStore } from 'react';
import {
  ArrowUp,
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  MapPin,
  Send,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { useStoreSettings } from '@/components/StoreSettingsProvider';

const emptySubscribe = () => () => {};

const TRUST_ITEMS = [
  {
    icon: Truck,
    title: 'Fast Dispatch',
    description: 'Reliable doorstep delivery across Nepal.',
  },
  {
    icon: Banknote,
    title: 'Cash on Delivery',
    description: 'Pay safely when your order arrives.',
  },
  {
    icon: ShieldCheck,
    title: 'PayBridge Ready',
    description: 'Protected online checkout in Rs.',
  },
] as const;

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
    <footer className="relative mt-auto overflow-hidden border-t border-zinc-800 bg-zinc-950 text-zinc-100">
      {/* Top emerald accent hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/80 to-transparent"
      />

      {/* Ambient radial glow & subtle dot texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-emerald-500/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, #fafafa 1px, transparent 0)',
          backgroundSize: '24px 24px',
        }}
      />

      <div className="relative mx-auto max-w-6xl px-6 pt-12">
        {/* Bento trust strip + back to top */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_ITEMS.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="group flex items-start gap-3.5 rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-4 backdrop-blur-sm transition-colors hover:border-emerald-500/40 hover:bg-zinc-900"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400 transition-transform group-hover:scale-105">
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-zinc-100">{title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                  {description}
                </p>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Back to top"
            className="group flex items-center justify-between gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-4 text-left backdrop-blur-sm transition-all hover:border-emerald-500/50 hover:bg-zinc-900"
          >
            <div>
              <p className="text-sm font-semibold text-zinc-100">Back to top</p>
              <p className="mt-0.5 text-xs text-zinc-400">
                Jump up to browse more
              </p>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-800 text-zinc-200 transition-all group-hover:-translate-y-0.5 group-hover:border-emerald-500/50 group-hover:bg-emerald-500 group-hover:text-zinc-950">
              <ArrowUp className="h-4 w-4" />
            </span>
          </button>
        </div>

        {/* Main editorial grid */}
        <div className="mt-12 grid grid-cols-1 gap-10 border-t border-zinc-800/80 pt-10 lg:grid-cols-12">
          {/* Brand column */}
          <div className="space-y-5 lg:col-span-4">
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/" className="inline-flex items-center">
                <BrandLogo size="md" inverted />
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                </span>
                Dispatching daily
              </span>
            </div>

            <p className="max-w-xs text-sm leading-relaxed text-zinc-400">
              {storeDescription}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-300">
                NPR (Rs.)
              </span>
              <span className="rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-300">
                COD
              </span>
              <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-medium text-emerald-300">
                PayBridge
              </span>
            </div>
          </div>

          {/* Link columns */}
          <div className="grid grid-cols-3 gap-6 lg:col-span-5">
            {FOOTER_COLUMNS.map((column) => (
              <div key={column.heading} className="space-y-3.5">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-zinc-500">
                  {column.heading}
                </h3>
                <ul className="space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="group inline-flex items-center gap-1 text-sm text-zinc-300 transition-colors hover:text-emerald-400"
                      >
                        <span>{link.label}</span>
                        <ArrowUpRight className="h-3 w-3 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Deal alerts card */}
          <div className="lg:col-span-3">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
              <h3 className="text-sm font-semibold text-zinc-100">
                Drop &amp; deal alerts
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                Get a heads-up when fresh stock and flash deals land.
              </p>

              {subscribed ? (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-xs font-medium text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>You&apos;re on the list! Thanks for joining.</span>
                </div>
              ) : (
                <form onSubmit={handleSubscribe} className="mt-4 space-y-2">
                  <label htmlFor="footer-alert-email" className="sr-only">
                    Email address
                  </label>
                  <input
                    id="footer-alert-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-zinc-700 !bg-zinc-950 px-3 py-2 text-xs !text-zinc-100 placeholder:!text-zinc-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Notify me
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Bottom legal & location bar */}
        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-zinc-800/80 pt-6 text-xs text-zinc-500 sm:flex-row sm:items-center">
          <p>&copy; {year} {storeName}. All rights reserved.</p>
          <p className="inline-flex items-center gap-1.5 text-zinc-400">
            <MapPin className="h-3.5 w-3.5 text-emerald-400" />
            <span>Nepal &middot; All prices in Nepalese Rupees (Rs.)</span>
          </p>
        </div>

        {/* Oversized signature wordmark watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none overflow-hidden pt-4 text-center"
        >
          <span className="block whitespace-nowrap bg-gradient-to-b from-zinc-700/45 via-zinc-800/20 to-transparent bg-clip-text text-[clamp(3.25rem,13.5vw,10.5rem)] font-black uppercase leading-[0.82] tracking-[-0.06em] text-transparent">
            {storeName}
          </span>
        </div>
      </div>
    </footer>
  );
}
