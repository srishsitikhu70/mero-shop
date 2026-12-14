'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Banknote, ShieldCheck, Truck } from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import { StoreNavbar } from '@/components/StoreNavbar';
import {
  fetchCategories,
  fetchProducts,
  type Category,
  type Product,
} from '@/lib/catalog';

export default function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [newArrivals, setNewArrivals] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchCategories(), fetchProducts({ limit: 4, sort: 'newest' })])
      .then(([cats, prods]) => {
        setCategories(cats);
        setNewArrivals(prods.items);
      })
      .catch(() => {
        // Storefront renders empty state if backend is offline
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-zinc-50">
      <StoreNavbar />

      <section className="border-b border-zinc-200 bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-6 py-16 lg:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <Banknote className="h-3.5 w-3.5" />
              100% Cash on Delivery Available
            </span>
            <h1 className="mt-4 text-4xl font-bold tracking-tight text-zinc-900 sm:text-5xl">
              Everyday essentials, delivered to your door.
            </h1>
            <p className="mt-4 text-base leading-7 text-zinc-600">
              Explore curated electronics, organic apparel, and minimalist home goods on X-Commerce.
              Inspect your order first and pay securely with Cash on Delivery.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/products"
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-6 py-3 text-sm font-semibold text-white hover:bg-zinc-800"
              >
                Shop catalog
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/register"
                className="rounded-xl border border-zinc-300 px-6 py-3 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
              >
                Create account
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-1">
            <div className="flex items-start gap-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
              <Banknote className="mt-0.5 h-6 w-6 shrink-0 text-zinc-900" />
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">Cash on Delivery Only</h3>
                <p className="mt-1 text-sm text-zinc-600">
                  No card required at checkout. Pay in cash when your package arrives.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
              <Truck className="mt-0.5 h-6 w-6 shrink-0 text-zinc-900" />
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">Real-Time Stock</h3>
                <p className="mt-1 text-sm text-zinc-600">
                  Every variant shows live warehouse availability before you order.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
              <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-zinc-900" />
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">Easy Order Tracking</h3>
                <p className="mt-1 text-sm text-zinc-600">
                  Track status from Confirmed to Shipped to Delivered in your account.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-12">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold tracking-tight text-zinc-900">Featured Categories</h2>
          <Link href="/products" className="text-sm font-medium text-zinc-700 hover:text-zinc-900">
            View all →
          </Link>
        </div>

        {loading ? (
          <p className="mt-6 text-sm text-zinc-500">Loading categories...</p>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-3">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/products?category=${cat.slug}`}
                className="group relative overflow-hidden rounded-2xl border border-zinc-200 bg-white p-6 transition hover:border-zinc-300 hover:shadow-md"
              >
                <h3 className="text-lg font-semibold text-zinc-900 group-hover:underline">
                  {cat.name}
                </h3>
                <p className="mt-1 text-sm text-zinc-600">{cat.description}</p>
                <p className="mt-4 text-xs font-medium uppercase tracking-wide text-zinc-500">
                  {cat._count?.products ?? 0} products
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-16">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold tracking-tight text-zinc-900">New Arrivals</h2>
          <Link href="/products" className="text-sm font-medium text-zinc-700 hover:text-zinc-900">
            Browse all →
          </Link>
        </div>

        {loading ? (
          <p className="mt-6 text-sm text-zinc-500">Loading products...</p>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
