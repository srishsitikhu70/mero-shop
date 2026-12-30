'use client';

import Image from 'next/image';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  FolderTree,
  Loader2,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Loader } from '@/components/Loader';
import { ProductCard } from '@/components/ProductCard';
import { StarRating } from '@/components/StarRating';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ProductGridSkeleton } from '@/components/ui/skeleton';
import { Select } from '@/components/ui/select';
import { useDebounce } from '@/hooks/useDebounce';
import {
  fetchCategories,
  fetchProducts,
  type ProductSort,
} from '@/lib/catalog';

const VALID_SORTS: ProductSort[] = ['newest', 'price_asc', 'price_desc'];

function getPageItems(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const items: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) items.push('ellipsis');
  for (let i = start; i <= end; i += 1) {
    items.push(i);
  }
  if (end < total - 1) items.push('ellipsis');
  items.push(total);
  return items;
}

function normalizeSort(raw: string | null): ProductSort {
  return raw && VALID_SORTS.includes(raw as ProductSort) ? (raw as ProductSort) : 'newest';
}

function CatalogContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const category = searchParams.get('category') ?? '';
  const selectedCategories = category
    ? category
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const urlSearch = searchParams.get('search') ?? '';
  const sort = normalizeSort(searchParams.get('sort'));
  const minPrice = searchParams.get('minPrice') ?? '';
  const maxPrice = searchParams.get('maxPrice') ?? '';
  const minRating = searchParams.get('minRating') ?? '';
  const page = Math.max(1, Math.floor(Number(searchParams.get('page')) || 1));
  const searchParamsString = searchParams.toString();

  const [searchInput, setSearchInput] = useState(urlSearch);

  const [filterOpen, setFilterOpen] = useState(false);
  const [pageMenuOpen, setPageMenuOpen] = useState(false);
  const [pageJumpInput, setPageJumpInput] = useState('');
  const paginationRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!filterOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [filterOpen]);

  useEffect(() => {
    if (!pageMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (paginationRef.current && !paginationRef.current.contains(e.target as Node)) {
        setPageMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPageMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [pageMenuOpen]);
  const [draftCategories, setDraftCategories] = useState<string[]>(selectedCategories);
  const [showAllFilterCategories, setShowAllFilterCategories] = useState(false);
  const [draftMinPrice, setDraftMinPrice] = useState(minPrice);
  const [draftMaxPrice, setDraftMaxPrice] = useState(maxPrice);
  const [draftMinRating, setDraftMinRating] = useState(minRating);

  const debouncedSearch = useDebounce(searchInput.trim(), 350);

  const parsedMinPrice =
    minPrice !== '' && Number.isFinite(Number(minPrice)) && Number(minPrice) >= 0
      ? Number(minPrice)
      : undefined;
  const parsedMaxPrice =
    maxPrice !== '' && Number.isFinite(Number(maxPrice)) && Number(maxPrice) >= 0
      ? Number(maxPrice)
      : undefined;
  const parsedMinRating =
    minRating !== '' && Number.isFinite(Number(minRating)) && Number(minRating) >= 1
      ? Number(minRating)
      : undefined;

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
  });

  const productsQuery = useQuery({
    queryKey: [
      'products',
      {
        page,
        limit: 12,
        category,
        search: urlSearch,
        sort,
        minPrice: parsedMinPrice,
        maxPrice: parsedMaxPrice,
        minRating: parsedMinRating,
      },
    ],
    queryFn: () =>
      fetchProducts({
        page,
        limit: 12,
        category: category || undefined,
        search: urlSearch || undefined,
        sort,
        minPrice: parsedMinPrice,
        maxPrice: parsedMaxPrice,
        minRating: parsedMinRating,
      }),
  });

  const categories = categoriesQuery.data ?? [];
  const products = productsQuery.data?.items ?? [];
  const totalPages = productsQuery.data?.totalPages ?? 1;
  const maxProductPrice = productsQuery.data?.maxProductPrice ?? 0;
  const total = productsQuery.data?.total ?? 0;
  const loading = productsQuery.isLoading;

  const activeFilterCount =
    selectedCategories.length +
    (minPrice !== '' ? 1 : 0) +
    (maxPrice !== '' ? 1 : 0) +
    (minRating !== '' ? 1 : 0);

  const updateParams = useCallback(
    (
      overrides: Partial<{
        category: string;
        search: string;
        sort: ProductSort;
        minPrice: string;
        maxPrice: string;
        minRating: string;
        page: number;
      }>,
    ) => {
      const next = {
        category: overrides.category ?? category,
        search: overrides.search ?? urlSearch,
        sort: overrides.sort ?? sort,
        minPrice: overrides.minPrice ?? minPrice,
        maxPrice: overrides.maxPrice ?? maxPrice,
        minRating: overrides.minRating ?? minRating,
        page: overrides.page ?? page,
      };
      const qs = new URLSearchParams();
      if (next.category) qs.set('category', next.category);
      if (next.search) qs.set('search', next.search);
      if (next.sort !== 'newest') qs.set('sort', next.sort);
      if (next.minPrice) qs.set('minPrice', next.minPrice);
      if (next.maxPrice) qs.set('maxPrice', next.maxPrice);
      if (next.minRating) qs.set('minRating', next.minRating);
      if (next.page > 1) qs.set('page', String(next.page));
      const query = qs.toString();
      if (query !== searchParamsString) {
        router.replace(`/products${query ? `?${query}` : ''}`);
      }
    },
    [category, urlSearch, sort, minPrice, maxPrice, minRating, page, router, searchParamsString],
  );

  useEffect(() => {
    if (debouncedSearch !== urlSearch) {
      updateParams({ search: debouncedSearch, page: 1 });
    }
  }, [debouncedSearch, urlSearch, updateParams]);

  useEffect(() => {
    if (!filterOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFilterOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [filterOpen]);

  function openFilterDrawer() {
    setDraftCategories(selectedCategories);
    setDraftMinPrice(minPrice);
    setDraftMaxPrice(maxPrice);
    setDraftMinRating(minRating);
    setFilterOpen(true);
  }

  function toggleDraftCategory(slug: string) {
    setDraftCategories((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
    );
  }

  function applyFilters() {
    updateParams({
      category: draftCategories.join(','),
      minPrice: draftMinPrice.trim(),
      maxPrice: draftMaxPrice.trim(),
      minRating: draftMinRating,
      page: 1,
    });
    setFilterOpen(false);
  }

  function clearAllFilters() {
    setSearchInput('');
    setDraftCategories([]);
    setDraftMinPrice('');
    setDraftMaxPrice('');
    setDraftMinRating('');
    setFilterOpen(false);
    updateParams({
      category: '',
      search: '',
      minPrice: '',
      maxPrice: '',
      minRating: '',
      page: 1,
    });
  }

  return (
    <div className="bg-zinc-50">
      <main className="mx-auto max-w-6xl px-6 py-10">
        {/* Redesigned Heading */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">
                Explore Our Products
              </h1>
              <p className="mt-1.5 text-sm text-zinc-600">
                {total} {total === 1 ? 'product' : 'products'} available
              </p>
            </div>
          </div>

          {/* Search beneath the heading (no search button) + Filter & Sort */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              {productsQuery.isFetching ? (
                <Loader2 className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 animate-spin text-zinc-400" />
              ) : (
                <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
              )}
              <Input
                type="search"
                placeholder="Search products..."
                aria-label="Search products"
                className="pl-10"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                }}
              />
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={openFilterDrawer}
                className="h-10 shrink-0"
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span>Filter</span>
                {activeFilterCount > 0 && (
                  <Badge variant="default" className="ml-0.5 px-1.5 py-0 text-[10px]">
                    {activeFilterCount}
                  </Badge>
                )}
              </Button>

              <Select
                value={sort}
                aria-label="Sort products"
                onChange={(e) => {
                  updateParams({ sort: normalizeSort(e.target.value), page: 1 });
                }}
              >
                <option value="newest">Newest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </Select>
            </div>
          </div>

          {activeFilterCount > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-4 text-xs">
              <span className="font-medium text-zinc-500">Active filters:</span>
              {selectedCategories.map((slug) => (
                <Badge key={slug} variant="secondary" className="gap-1">
                  Category: {categories.find((c) => c.slug === slug)?.name ?? slug}
                  <button
                    type="button"
                    aria-label={`Remove ${slug} filter`}
                    onClick={() =>
                      updateParams({
                        category: selectedCategories.filter((s) => s !== slug).join(','),
                        page: 1,
                      })
                    }
                    className="ml-0.5 rounded-full hover:text-zinc-900"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
              {minPrice && (
                <Badge variant="secondary" className="gap-1">
                  Min: Rs. {minPrice}
                  <button
                    type="button"
                    aria-label="Clear min price filter"
                    onClick={() => updateParams({ minPrice: '', page: 1 })}
                    className="ml-0.5 rounded-full hover:text-zinc-900"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
              {maxPrice && (
                <Badge variant="secondary" className="gap-1">
                  Max: Rs. {maxPrice}
                  <button
                    type="button"
                    aria-label="Clear max price filter"
                    onClick={() => updateParams({ maxPrice: '', page: 1 })}
                    className="ml-0.5 rounded-full hover:text-zinc-900"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
              {minRating && (
                <Badge variant="secondary" className="gap-1">
                  Rating: {minRating}★ &amp; up
                  <button
                    type="button"
                    aria-label="Clear rating filter"
                    onClick={() => updateParams({ minRating: '', page: 1 })}
                    className="ml-0.5 rounded-full hover:text-zinc-900"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
              <Button type="button" variant="link" size="xs" onClick={clearAllFilters}>
                Clear all
              </Button>
            </div>
          )}
        </section>

        {loading ? (
          <ProductGridSkeleton count={8} className="mt-6" />
        ) : products.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-zinc-200 bg-white p-12 text-center">
            <p className="text-base font-medium text-zinc-900">No matching products found</p>
            <p className="mt-1 text-sm text-zinc-500">
              Try clearing filters or searching for another keyword.
            </p>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div ref={paginationRef} className="mt-10 flex items-center justify-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={page <= 1}
              aria-label="Previous page"
              onClick={() => updateParams({ page: page - 1 })}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            {getPageItems(page, totalPages).map((item, idx) =>
              item === 'ellipsis' ? (
                <div key={`ellipsis-${idx}`} className="relative">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Go to page"
                    aria-expanded={pageMenuOpen}
                    onClick={() => {
                      setPageJumpInput(String(page));
                      setPageMenuOpen((prev) => !prev);
                    }}
                  >
                    &hellip;
                  </Button>
                  {pageMenuOpen && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const parsed = Number.parseInt(pageJumpInput, 10);
                        if (!Number.isFinite(parsed)) return;
                        const target = Math.min(totalPages, Math.max(1, parsed));
                        setPageMenuOpen(false);
                        updateParams({ page: target });
                      }}
                      className="absolute bottom-full left-1/2 z-20 mb-2 flex -translate-x-1/2 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white p-1.5 shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
                    >
                      <Input
                        type="number"
                        min={1}
                        max={totalPages}
                        autoFocus
                        aria-label="Page number"
                        value={pageJumpInput}
                        onChange={(e) => setPageJumpInput(e.target.value)}
                        className="h-8 w-16 px-2 text-center text-sm"
                      />
                      <Button type="submit" size="sm" className="h-8 px-2.5">
                        Go
                      </Button>
                    </form>
                  )}
                </div>
              ) : (
                <Button
                  key={item}
                  type="button"
                  variant={item === page ? 'default' : 'outline'}
                  size="icon"
                  aria-label={`Page ${item}`}
                  aria-current={item === page ? 'page' : undefined}
                  onClick={() => {
                    setPageMenuOpen(false);
                    updateParams({ page: item });
                  }}
                >
                  {item}
                </Button>
              ),
            )}

            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={page >= totalPages}
              aria-label="Next page"
              onClick={() => updateParams({ page: page + 1 })}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </main>

      {/* Right-Side Filter Drawer */}
      {filterOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="animate-fade-in fixed inset-0 bg-black/40"
            onClick={() => setFilterOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-label="Filter products"
            className="animate-drawer-in-right relative z-10 flex h-dvh max-h-dvh w-full max-w-sm flex-col bg-white shadow-2xl dark:bg-zinc-900"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-6 py-4">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-zinc-700" />
                <h2 className="text-base font-semibold text-zinc-900">Filter Products</h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setFilterOpen(false)}
                aria-label="Close filter drawer"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {/* Categories */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Categories
                </h3>
                <div className="mt-3 space-y-2">
                  <label className="flex cursor-pointer items-center justify-between rounded-lg border border-zinc-200 px-3 py-2 text-sm">
                    <span className="flex items-center gap-2.5 font-medium text-zinc-900">
                      <input
                        type="checkbox"
                        checked={draftCategories.length === 0}
                        onChange={() => setDraftCategories([])}
                        className="h-4 w-4 accent-zinc-900"
                      />
                      All Categories
                    </span>
                  </label>
                  {(showAllFilterCategories ? categories : categories.slice(0, 5)).map((cat) => (
                    <label
                      key={cat.id}
                      className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-800"
                    >
                      <span className="flex min-w-0 items-center gap-2.5 font-medium text-zinc-900 dark:text-zinc-100">
                        <input
                          type="checkbox"
                          checked={draftCategories.includes(cat.slug)}
                          onChange={() => toggleDraftCategory(cat.slug)}
                          className="h-4 w-4 shrink-0 accent-zinc-900"
                        />
                        {cat.imageUrl ? (
                          <Image
                            src={cat.imageUrl}
                            alt={cat.name}
                            width={32}
                            height={32}
                            className="h-8 w-8 shrink-0 rounded-md object-cover"
                          />
                        ) : (
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-zinc-400 dark:bg-zinc-800">
                            <FolderTree className="h-4 w-4" />
                          </span>
                        )}
                        <span className="truncate">{cat.name}</span>
                      </span>
                      {cat._count?.products !== undefined && (
                        <span className="shrink-0 text-xs text-zinc-500">
                          {cat._count.products}
                        </span>
                      )}
                    </label>
                  ))}
                  {categories.length > 5 && (
                    <button
                      type="button"
                      onClick={() => setShowAllFilterCategories((prev) => !prev)}
                      className="w-full rounded-lg border border-dashed border-zinc-300 px-3 py-2 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                    >
                      {showAllFilterCategories
                        ? 'Show less'
                        : `Show more (${categories.length - 5} more)`}
                    </button>
                  )}
                </div>
              </div>

              {/* Price Min / Max */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Price Range (Rs.)
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="filter-min-price">Min Price</Label>
                    <Input
                      id="filter-min-price"
                      type="number"
                      min={0}
                      placeholder="0"
                      value={draftMinPrice}
                      onChange={(e) => setDraftMinPrice(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="filter-max-price">Max Price</Label>
                    <Input
                      id="filter-max-price"
                      type="number"
                      min={0}
                      placeholder={maxProductPrice > 0 ? String(Math.ceil(maxProductPrice)) : 'Any'}
                      value={draftMaxPrice}
                      onChange={(e) => setDraftMaxPrice(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Star Rating */}
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    Minimum Rating
                  </h3>
                  {draftMinRating && (
                    <button
                      type="button"
                      onClick={() => setDraftMinRating('')}
                      className="text-xs font-medium text-zinc-500 hover:text-zinc-900 hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between rounded-lg border border-zinc-200 px-3 py-2.5">
                  <StarRating
                    value={draftMinRating ? Number(draftMinRating) : 0}
                    size="lg"
                    interactive
                    onChange={(stars) =>
                      setDraftMinRating(draftMinRating === String(stars) ? '' : String(stars))
                    }
                  />
                  <span className="text-xs font-medium text-zinc-600">
                    {draftMinRating ? `${draftMinRating}★ & up` : 'Any rating'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-3 border-t border-zinc-200 px-6 py-4">
              <Button
                type="button"
                variant="outline"
                onClick={clearAllFilters}
                className="flex-1"
              >
                Clear All
              </Button>
              <Button type="button" onClick={applyFilters} className="flex-1">
                Apply Filters
              </Button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={<Loader fullScreen label="Loading catalog..." />}
    >
      <CatalogContent />
    </Suspense>
  );
}
