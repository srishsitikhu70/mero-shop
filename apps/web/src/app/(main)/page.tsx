'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  FolderTree,
  Zap,
} from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import {
  CategoryGridSkeleton,
  ProductGridSkeleton,
} from '@/components/ui/skeleton';
import { useStoreSettings } from '@/components/StoreSettingsProvider';
import { fetchCategories, fetchProducts } from '@/lib/catalog';
import { formatCurrency } from '@/lib/currency';

function getRemaining24hSeconds(): number {
  const now = new Date();
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 999);
  return Math.max(0, Math.floor((endOfDay.getTime() - now.getTime()) / 1000));
}

function formatCountdown(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    hh: String(hours).padStart(2, '0'),
    mm: String(minutes).padStart(2, '0'),
    ss: String(seconds).padStart(2, '0'),
  };
}

export default function HomePage() {
  const { storeName, storeDescription } = useStoreSettings();
  const [slideIndex, setSlideIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartXRef = useRef<number | null>(null);
  const didDragRef = useRef(false);
  const wheelCooldownRef = useRef(0);

  const featuredQuery = useQuery({
    queryKey: ['products', { featured: true, limit: 6 }],
    queryFn: () => fetchProducts({ featured: true, limit: 6 }),
  });

  const flashSaleQuery = useQuery({
    queryKey: ['products', { flashSale: true, limit: 4 }],
    queryFn: () => fetchProducts({ flashSale: true, limit: 4 }),
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
  });

  const newArrivalsQuery = useQuery({
    queryKey: ['products', { limit: 4, sort: 'newest' }],
    queryFn: () => fetchProducts({ limit: 4, sort: 'newest' }),
  });

  const featuredProducts = featuredQuery.data?.items ?? [];
  const flashSaleProducts = flashSaleQuery.data?.items ?? [];
  const categories = categoriesQuery.data ?? [];
  const newArrivals = newArrivalsQuery.data?.items ?? [];
  const loading = categoriesQuery.isLoading || newArrivalsQuery.isLoading;

  const earliestFlashSaleEndMs = flashSaleProducts.reduce<number | null>((min, product) => {
    if (!product.flashSaleEndsAt) return min;
    const ms = new Date(product.flashSaleEndsAt).getTime();
    if (!Number.isFinite(ms)) return min;
    return min === null ? ms : Math.min(min, ms);
  }, null);

  const refetchFlashSales = flashSaleQuery.refetch;
  useEffect(() => {
    const updateClock = () => {
      if (earliestFlashSaleEndMs !== null) {
        const remaining = Math.max(0, Math.floor((earliestFlashSaleEndMs - Date.now()) / 1000));
        setSecondsLeft(remaining);
        if (remaining === 0) {
          void refetchFlashSales();
        }
        return;
      }
      setSecondsLeft(getRemaining24hSeconds());
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, [earliestFlashSaleEndMs, refetchFlashSales]);

  useEffect(() => {
    if (featuredProducts.length <= 1 || isDragging) return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % featuredProducts.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [featuredProducts.length, isDragging]);

  const handleCarouselPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (featuredProducts.length <= 1) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragStartXRef.current = e.clientX;
    didDragRef.current = false;
    setIsDragging(true);
    setDragOffsetPx(0);
  };

  const handleCarouselPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || dragStartXRef.current === null) return;
    const delta = e.clientX - dragStartXRef.current;
    if (Math.abs(delta) > 6) {
      didDragRef.current = true;
    }
    setDragOffsetPx(delta);
  };

  const finishCarouselDrag = () => {
    if (!isDragging) return;
    const threshold = 60;
    if (dragOffsetPx <= -threshold) {
      setSlideIndex((prev) => (prev + 1) % featuredProducts.length);
    } else if (dragOffsetPx >= threshold) {
      setSlideIndex((prev) => (prev - 1 + featuredProducts.length) % featuredProducts.length);
    }
    dragStartXRef.current = null;
    setIsDragging(false);
    setDragOffsetPx(0);
  };

  const handleCarouselWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (featuredProducts.length <= 1) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 20) return;
    const now = Date.now();
    if (now < wheelCooldownRef.current) return;
    wheelCooldownRef.current = now + 450;
    if (e.deltaX > 0) {
      setSlideIndex((prev) => (prev + 1) % featuredProducts.length);
    } else {
      setSlideIndex((prev) => (prev - 1 + featuredProducts.length) % featuredProducts.length);
    }
  };

  const activeSlideIndex =
    featuredProducts.length > 0 ? slideIndex % featuredProducts.length : 0;
  const countdown = formatCountdown(secondsLeft);

  return (
    <div className="bg-zinc-50">
      {/* Top Auto-Sliding Featured Ads Banner */}
      <section className="border-b border-zinc-200 bg-white text-zinc-900">
        <div className="relative mx-auto max-w-6xl px-6 py-10">
          {featuredProducts.length > 0 ? (
            <div
              onPointerDown={handleCarouselPointerDown}
              onPointerMove={handleCarouselPointerMove}
              onPointerUp={finishCarouselDrag}
              onPointerCancel={finishCarouselDrag}
              onPointerLeave={finishCarouselDrag}
              onWheel={handleCarouselWheel}
              onClickCapture={(e) => {
                if (didDragRef.current) {
                  e.preventDefault();
                  e.stopPropagation();
                  didDragRef.current = false;
                }
              }}
              className={`overflow-hidden select-none touch-pan-y ${
                featuredProducts.length > 1
                  ? isDragging
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
                  : ''
              }`}
            >
              <div
                className={`flex ${
                  isDragging ? '' : 'transition-transform duration-500 ease-out'
                }`}
                style={{
                  transform: `translateX(calc(-${activeSlideIndex * 100}% + ${dragOffsetPx}px))`,
                }}
              >
                {featuredProducts.map((featuredItem) => (
                  <div
                    key={featuredItem.id}
                    className="grid w-full shrink-0 grid-cols-1 items-center gap-8 md:grid-cols-2"
                  >
                    <div className="space-y-4">
                      <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                        Featured &middot; {featuredItem.category.name}
                      </p>
                      <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
                        {featuredItem.name}
                      </h2>
                      <p className="line-clamp-2 text-sm text-zinc-600">
                        {featuredItem.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-4 pt-2">
                        <span className="text-2xl font-bold text-zinc-900">
                          {formatCurrency(featuredItem.basePrice)}
                        </span>
                        <Link
                          href={`/products/${featuredItem.slug}`}
                          draggable={false}
                          className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                        >
                          Shop Featured
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </div>
                    </div>

                    <div className="relative aspect-[16/10] w-full max-w-md overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100 md:ml-auto">
                      <Image
                        src={
                          featuredItem.images.find((url) => url.trim().length > 0) ??
                          'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80'
                        }
                        alt={featuredItem.name}
                        fill
                        draggable={false}
                        sizes="(max-width: 768px) 100vw, 448px"
                        className="object-cover"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  Featured Collection
                </h2>
                <p className="mt-1.5 text-sm text-zinc-600">
                  Handpicked essentials, delivered with Cash on Delivery.
                </p>
              </div>
              <Link
                href="/products"
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Explore Products
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}

          {featuredProducts.length > 1 && (
            <div className="mt-6 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {featuredProducts.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSlideIndex(idx)}
                    aria-label={`Go to featured slide ${idx + 1}`}
                    className={`h-2 rounded-full transition-all ${
                      idx === activeSlideIndex
                        ? 'w-6 bg-zinc-900 dark:!bg-zinc-100'
                        : 'w-2 bg-zinc-300 dark:!bg-zinc-600'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSlideIndex(
                      (prev) => (prev - 1 + featuredProducts.length) % featuredProducts.length,
                    )
                  }
                  aria-label="Previous featured product"
                  className="rounded-lg border border-zinc-300 p-1.5 text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSlideIndex((prev) => (prev + 1) % featuredProducts.length)
                  }
                  aria-label="Next featured product"
                  className="rounded-lg border border-zinc-300 p-1.5 text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 24-Hour Flash Sale Section */}
      {flashSaleProducts.length > 0 && (
        <section className="mx-auto max-w-6xl px-6 pt-10">
          <div className="rounded-2xl bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 pb-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-white">
                  <Zap className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-zinc-900">
                    24-Hour Flash Sale
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Limited-time deals refreshing every 24 hours.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-red-600" />
                <span className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                  Ends in
                </span>
                <div className="flex items-center gap-1 font-mono text-sm font-bold">
                  <span className="rounded-md bg-zinc-900 px-2 py-1 text-white">
                    {countdown.hh}
                  </span>
                  <span className="text-zinc-500">:</span>
                  <span className="rounded-md bg-zinc-900 px-2 py-1 text-white">
                    {countdown.mm}
                  </span>
                  <span className="text-zinc-500">:</span>
                  <span className="rounded-md bg-red-600 px-2 py-1 text-white">
                    {countdown.ss}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {flashSaleProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="mt-10 border-y border-zinc-200 bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-6 py-14 md:grid-cols-2">
          <div>
            <h1 className="text-4xl font-bold tracking-tight text-zinc-900 sm:text-5xl">
              Everyday essentials, delivered to your door.
            </h1>
            <p className="mt-4 text-base leading-7 text-zinc-600">
              {storeDescription ||
                `Explore curated electronics, organic apparel, and minimalist home goods on ${storeName}.`}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/products"
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-6 py-3 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Shop catalog
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/contact"
                className="rounded-xl border border-zinc-300 px-6 py-3 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
              >
                Ask about products
              </Link>
            </div>
          </div>

          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100">
            <Image
              src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&q=80"
              alt={`${storeName} curated everyday essentials`}
              fill
              sizes="(max-width: 768px) 100vw, 540px"
              className="object-cover"
            />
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
          <CategoryGridSkeleton count={3} />
        ) : (
          <>
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-3">
              {(showAllCategories ? categories : categories.slice(0, 5)).map((cat) => (
                <Link
                  key={cat.id}
                  href={`/products?category=${cat.slug}`}
                  className="group relative flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white transition hover:border-zinc-300 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-800">
                    {cat.imageUrl ? (
                      <Image
                        src={cat.imageUrl}
                        alt={cat.name}
                        fill
                        sizes="(max-width: 640px) 100vw, 33vw"
                        className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-zinc-400">
                        <FolderTree className="h-8 w-8" />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <h3 className="text-lg font-semibold text-zinc-900 group-hover:underline dark:text-zinc-100">
                        {cat.name}
                      </h3>
                      {cat.description && (
                        <p className="mt-1 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">
                          {cat.description}
                        </p>
                      )}
                    </div>
                    <p className="mt-4 text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                      {cat._count?.products ?? 0} products
                    </p>
                  </div>
                </Link>
              ))}
            </div>

            {categories.length > 5 && (
              <div className="mt-6 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAllCategories((prev) => !prev)}
                  className="rounded-xl border border-zinc-300 bg-white px-5 py-2 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  {showAllCategories
                    ? 'Show less'
                    : `Show more (${categories.length - 5} more)`}
                </button>
              </div>
            )}
          </>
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
          <ProductGridSkeleton count={4} className="mt-6" />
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
