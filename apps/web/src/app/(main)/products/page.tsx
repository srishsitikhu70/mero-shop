'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, Search } from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useDebounce } from '@/hooks/useDebounce';
import {
  fetchCategories,
  fetchProducts,
  type ProductSort,
} from '@/lib/catalog';

function CatalogContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialCategory = searchParams.get('category') ?? '';
  const initialSearch = searchParams.get('search') ?? '';
  const initialSort = (searchParams.get('sort') as ProductSort | null) ?? 'newest';
  const initialPage = Math.max(1, Number(searchParams.get('page')) || 1);

  const [category, setCategory] = useState(initialCategory);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [sort, setSort] = useState<ProductSort>(initialSort);
  const [page, setPage] = useState(initialPage);

  const debouncedSearch = useDebounce(searchInput.trim(), 350);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
  });

  const productsQuery = useQuery({
    queryKey: ['products', { page, limit: 8, category, search: debouncedSearch, sort }],
    queryFn: () =>
      fetchProducts({
        page,
        limit: 8,
        category: category || undefined,
        search: debouncedSearch || undefined,
        sort,
      }),
  });

  const categories = categoriesQuery.data ?? [];
  const products = productsQuery.data?.items ?? [];
  const totalPages = productsQuery.data?.totalPages ?? 1;
  const total = productsQuery.data?.total ?? 0;
  const loading = productsQuery.isLoading;

  const syncUrl = useCallback(
    (next: { category: string; search: string; sort: ProductSort; page: number }) => {
      const qs = new URLSearchParams();
      if (next.category) qs.set('category', next.category);
      if (next.search) qs.set('search', next.search);
      if (next.sort !== 'newest') qs.set('sort', next.sort);
      if (next.page > 1) qs.set('page', String(next.page));
      const query = qs.toString();
      router.replace(`/products${query ? `?${query}` : ''}`);
    },
    [router],
  );

  useEffect(() => {
    syncUrl({ category, search: debouncedSearch, sort, page });
  }, [category, debouncedSearch, sort, page, syncUrl]);

  function handleSearchChange(value: string) {
    setSearchInput(value);
    setPage(1);
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    syncUrl({ category, search: searchInput.trim(), sort, page: 1 });
  }

  function handleSelectCategory(slug: string) {
    setCategory(slug);
    setPage(1);
  }

  function handleSortChange(nextSort: ProductSort) {
    setSort(nextSort);
    setPage(1);
  }

  function handlePageChange(nextPage: number) {
    setPage(nextPage);
  }

  return (
    <div className="bg-zinc-50">

      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Product Catalog</h1>
            <p className="mt-1 text-sm text-zinc-600">
              {total} {total === 1 ? 'product' : 'products'} available for Cash on Delivery
            </p>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="flex w-full gap-2 md:w-auto"
          >
            <div className="relative flex-1 md:w-72">
              {productsQuery.isFetching ? (
                <Loader2 className="pointer-events-none absolute left-3 top-3 h-4 w-4 animate-spin text-zinc-400" />
              ) : (
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-zinc-400" />
              )}
              <Input
                type="search"
                placeholder="Search products..."
                className="pl-9"
                value={searchInput}
                onChange={(e) => handleSearchChange(e.target.value)}
              />
            </div>
            <Button type="submit">Search</Button>
          </form>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleSelectCategory('')}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                category === ''
                  ? 'bg-zinc-900 text-white'
                  : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectCategory(cat.slug)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                  category === cat.slug
                    ? 'bg-zinc-900 text-white'
                    : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <Select
            value={sort}
            onChange={(e) => handleSortChange(e.target.value as ProductSort)}
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </Select>
        </div>

        {loading ? (
          <p className="mt-10 text-sm text-zinc-500">Loading catalog...</p>
        ) : products.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-zinc-200 bg-white p-10 text-center">
            <p className="text-base font-medium text-zinc-900">No matching products found</p>
            <p className="mt-1 text-sm text-zinc-600">
              Try clearing your search term or selecting another category.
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
          <div className="mt-10 flex items-center justify-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => handlePageChange(page - 1)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 disabled:opacity-50"
            >
              Previous
            </button>
            <span className="px-3 text-sm text-zinc-600">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => handlePageChange(page + 1)}
              className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-zinc-50 text-sm text-zinc-500">
          Loading catalog...
        </div>
      }
    >
      <CatalogContent />
    </Suspense>
  );
}
