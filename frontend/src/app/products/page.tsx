'use client';

import { Suspense, useCallback, useEffect, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import { StoreNavbar } from '@/components/StoreNavbar';
import {
  fetchCategories,
  fetchProducts,
  type Category,
  type Product,
  type ProductSort,
} from '@/lib/catalog';

function CatalogContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialCategory = searchParams.get('category') ?? '';
  const initialSearch = searchParams.get('search') ?? '';
  const initialSort = (searchParams.get('sort') as ProductSort | null) ?? 'newest';
  const initialPage = Math.max(1, Number(searchParams.get('page')) || 1);

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState(initialCategory);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [sort, setSort] = useState<ProductSort>(initialSort);
  const [page, setPage] = useState(initialPage);

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch(() => {});
  }, []);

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
    fetchProducts({
      page,
      limit: 8,
      category: category || undefined,
      search: searchTerm || undefined,
      sort,
    })
      .then((res) => {
        setProducts(res.items);
        setTotalPages(res.totalPages);
        setTotal(res.total);
      })
      .catch(() => {
        setProducts([]);
      })
      .finally(() => setLoading(false));
  }, [page, category, searchTerm, sort]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setPage(1);
    setSearchTerm(searchInput.trim());
    syncUrl({ category, search: searchInput.trim(), sort, page: 1 });
  }

  function handleSelectCategory(slug: string) {
    setLoading(true);
    setCategory(slug);
    setPage(1);
    syncUrl({ category: slug, search: searchTerm, sort, page: 1 });
  }

  function handleSortChange(nextSort: ProductSort) {
    setLoading(true);
    setSort(nextSort);
    setPage(1);
    syncUrl({ category, search: searchTerm, sort: nextSort, page: 1 });
  }

  function handlePageChange(nextPage: number) {
    setLoading(true);
    setPage(nextPage);
    syncUrl({ category, search: searchTerm, sort, page: nextPage });
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <StoreNavbar />

      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Product Catalog</h1>
            <p className="mt-1 text-sm text-zinc-600">
              {total} {total === 1 ? 'product' : 'products'} available for Cash on Delivery
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex w-full gap-2 md:w-auto">
            <div className="relative flex-1 md:w-72">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search products..."
                className="w-full rounded-lg border border-zinc-300 bg-white py-2 pl-9 pr-3 text-sm text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
            >
              Search
            </button>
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

          <select
            value={sort}
            onChange={(e) => handleSortChange(e.target.value as ProductSort)}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:border-zinc-900"
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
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
