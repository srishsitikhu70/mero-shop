'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Banknote, CheckCircle2, Minus, Plus, ShoppingBag } from 'lucide-react';
import { fetchProductBySlug, formatPrice, type ProductVariant } from '@/lib/catalog';
import { useCartStore } from '@/store/cart';

function ProductDetailContent() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const addItem = useCartStore((s) => s.addItem);
  const cartError = useCartStore((s) => s.error);

  const [selectedVariantOverride, setSelectedVariantOverride] = useState<ProductVariant | null>(null);
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addedNotice, setAddedNotice] = useState(false);

  const productQuery = useQuery({
    queryKey: ['product', slug],
    queryFn: () => fetchProductBySlug(slug),
    enabled: Boolean(slug),
  });

  const product = productQuery.data ?? null;
  const selectedVariant = selectedVariantOverride ?? product?.variants[0] ?? null;
  const loading = productQuery.isLoading;
  const error =
    productQuery.error instanceof Error
      ? productQuery.error.message
      : productQuery.error
        ? 'Product not found'
        : null;

  const maxStock = selectedVariant?.stock ?? 0;

  function handleSelectVariant(variant: ProductVariant) {
    setSelectedVariantOverride(variant);
    setQuantity((prev) => Math.max(1, Math.min(prev, variant.stock || 1)));
    setAddedNotice(false);
  }

  async function handleAddToCart() {
    if (!product || !selectedVariant || maxStock === 0) return;
    await addItem({
      variantId: selectedVariant.id,
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      variantName: selectedVariant.name,
      sku: selectedVariant.sku,
      price: Number(selectedVariant.price),
      stock: selectedVariant.stock,
      image: selectedVariant.ImageUrl ?? product.images[0] ?? null,
      quantity,
    });
    setAddedNotice(true);
  }

  return (
    <div className="bg-zinc-50">

      <main className="mx-auto max-w-6xl px-6 py-8">
        <Link
          href="/products"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to catalog
        </Link>

        {loading ? (
          <p className="mt-8 text-sm text-zinc-500">Loading product...</p>
        ) : error || !product ? (
          <div className="mt-8 rounded-2xl border border-red-200 bg-white p-8 text-center">
            <p className="text-base font-medium text-zinc-900">{error ?? 'Product not found'}</p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-2">
            <div className="space-y-4">
              <div className="relative aspect-square overflow-hidden rounded-2xl border border-zinc-200 bg-white">
                <Image
                  src={
                    selectedVariant?.ImageUrl ??
                    product.images[selectedImage] ??
                    product.images[0] ??
                    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80'
                  }
                  alt={product.name}
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
              {product.images.length > 1 && (
                <div className="flex gap-3">
                  {product.images.map((img, idx) => (
                    <button
                      key={img}
                      type="button"
                      onClick={() => setSelectedImage(idx)}
                      className={`relative h-20 w-20 overflow-hidden rounded-xl border-2 ${
                        selectedImage === idx ? 'border-zinc-900' : 'border-transparent'
                      }`}
                    >
                      <Image src={img} alt="" fill sizes="80px" className="object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-8">
              <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                {product.category.name}
              </span>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-zinc-900">
                {product.name}
              </h1>
              <p className="mt-3 text-2xl font-bold text-zinc-900">
                {formatPrice(selectedVariant?.price ?? product.basePrice)}
              </p>

              <p className="mt-4 text-sm leading-6 text-zinc-600">{product.description}</p>

              <div className="mt-6 border-t border-zinc-100 pt-6">
                <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Select Variant
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {product.variants.map((variant) => (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => handleSelectVariant(variant)}
                      className={`rounded-xl border px-4 py-2 text-sm font-medium transition ${
                        selectedVariant?.id === variant.id
                          ? 'border-zinc-900 bg-zinc-900 text-white'
                          : 'border-zinc-300 bg-white text-zinc-800 hover:border-zinc-500'
                      }`}
                    >
                      {variant.name}
                    </button>
                  ))}
                </div>

                {selectedVariant && (
                  <div className="mt-4 flex items-center gap-3 text-sm">
                    <span className="text-zinc-500">SKU: {selectedVariant.sku}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        maxStock > 5
                          ? 'bg-emerald-50 text-emerald-700'
                          : maxStock > 0
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {maxStock > 5
                        ? `In Stock (${maxStock} available)`
                        : maxStock > 0
                          ? `Low Stock (${maxStock} left)`
                          : 'Out of Stock'}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-6 flex items-center gap-4">
                <div className="inline-flex items-center rounded-xl border border-zinc-300">
                  <button
                    type="button"
                    disabled={quantity <= 1 || maxStock === 0}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="p-2.5 text-zinc-700 disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-semibold text-zinc-900">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    disabled={quantity >= maxStock || maxStock === 0}
                    onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                    className="p-2.5 text-zinc-700 disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!selectedVariant || maxStock === 0}
                  onClick={() => void handleAddToCart()}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-zinc-900 px-6 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  <ShoppingBag className="h-4 w-4" />
                  {maxStock === 0 ? 'Out of Stock' : 'Add to Cart'}
                </button>
              </div>

              {cartError && (
                <p className="mt-3 text-sm font-medium text-red-600">{cartError}</p>
              )}

              {addedNotice && (
                <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  Added {quantity} × {selectedVariant?.name}
                </p>
              )}

              <div className="mt-6 flex items-center gap-3 rounded-xl bg-zinc-50 p-4 text-sm text-zinc-700">
                <Banknote className="h-5 w-5 shrink-0 text-emerald-700" />
                <span>Pay with Cash on Delivery when your order arrives.</span>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function ProductDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-zinc-50 text-sm text-zinc-500">
          Loading product...
        </div>
      }
    >
      <ProductDetailContent />
    </Suspense>
  );
}
