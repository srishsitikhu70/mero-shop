'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { ArrowLeft, Banknote, CheckCircle2, MessageSquare, ShoppingBag, X } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { Loader } from '@/components/Loader';
import { QuantityStepper } from '@/components/QuantityStepper';
import { StarRating } from '@/components/StarRating';
import { StatusAlert } from '@/components/StatusAlert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  ProductDetailSkeleton,
  ReviewListSkeleton,
} from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import {
  createProductReview,
  fetchProductBySlug,
  fetchProductReviews,
  getDiscountedPrice,
  type ProductVariant,
} from '@/lib/catalog';
import { formatCurrency } from '@/lib/currency';
import { reviewSchema, type ReviewFormValues } from '@/schemas/review.schema';
import { useCartStore } from '@/store/cart';

function ProductDetailContent() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const addItem = useCartStore((s) => s.addItem);
  const cartError = useCartStore((s) => s.error);

  const [selectedVariantOverride, setSelectedVariantOverride] = useState<ProductVariant | null>(null);
  const [selectedImage, setSelectedImage] = useState(0);
  const [preferGalleryImage, setPreferGalleryImage] = useState(false);
  const [isImageDialogOpen, setIsImageDialogOpen] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [quantity, setQuantity] = useState(1);
  const [addedNotice, setAddedNotice] = useState<{
    quantity: number;
    variantName: string;
  } | null>(null);

  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState<string | null>(null);

  const reviewForm = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      author: '',
      rating: 5,
      comment: '',
    },
  });
  const reviewRating = useWatch({ control: reviewForm.control, name: 'rating' }) ?? 5;

  const productQuery = useQuery({
    queryKey: ['product', slug],
    queryFn: () => fetchProductBySlug(slug),
    enabled: Boolean(slug),
  });

  const reviewsQuery = useQuery({
    queryKey: ['product', slug, 'reviews'],
    queryFn: () => fetchProductReviews(slug),
    enabled: Boolean(slug),
  });

  async function handleSubmitReview(values: ReviewFormValues) {
    setReviewError(null);
    setReviewSuccess(null);
    if (!user && values.author.trim().length === 0) {
      reviewForm.setError('author', { message: 'Your name is required' });
      return;
    }
    try {
      await createProductReview(slug, {
        author: user ? undefined : values.author.trim(),
        rating: values.rating,
        comment: values.comment.trim(),
      });
      reviewForm.reset({ author: '', rating: 5, comment: '' });
      setReviewSuccess('Thank you! Your review has been posted.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['product', slug, 'reviews'] }),
        queryClient.invalidateQueries({ queryKey: ['product', slug] }),
      ]);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to submit review');
    }
  }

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
    setPreferGalleryImage(false);
    setQuantity((prev) => Math.max(1, Math.min(prev, variant.stock || 1)));
    setAddedNotice(null);
  }

  async function handleAddToCart() {
    if (!product || !selectedVariant || maxStock === 0) return;
    setAddedNotice(null);
    const addedQuantity = quantity;
    const addedVariantName = selectedVariant.name;
    const unitPrice = getDiscountedPrice(selectedVariant.price, product.discountPercent ?? 0);
    const ok = await addItem({
      variantId: selectedVariant.id,
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      variantName: addedVariantName,
      sku: selectedVariant.sku,
      price: unitPrice,
      stock: selectedVariant.stock,
      image: selectedVariant.ImageUrl?.trim() || product.images.find(Boolean) || null,
      quantity: addedQuantity,
    });
    if (ok) {
      setAddedNotice({ quantity: addedQuantity, variantName: addedVariantName });
    }
  }

  return (
    <div className="bg-zinc-50">

      <main className="mx-auto max-w-6xl px-6 pb-24 pt-8 sm:pb-8">
        <Link
          href="/products"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to catalog
        </Link>

        {loading ? (
          <ProductDetailSkeleton />
        ) : error || !product ? (
          <div className="mt-8 rounded-2xl border border-red-200 bg-white p-8 text-center">
            <p className="text-base font-medium text-zinc-900">{error ?? 'Product not found'}</p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-2">
            <div className="space-y-4">
              {(() => {
                const activeImageUrl =
                  (!preferGalleryImage && selectedVariant?.ImageUrl?.trim()) ||
                  product.images[selectedImage]?.trim() ||
                  product.images.find((url) => url.trim().length > 0) ||
                  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80';

                return (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsImageDialogOpen(true)}
                      onMouseEnter={() => setIsZoomed(true)}
                      onMouseLeave={() => {
                        setIsZoomed(false);
                        setZoomOrigin({ x: 50, y: 50 });
                      }}
                      onMouseMove={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const x = ((e.clientX - rect.left) / rect.width) * 100;
                        const y = ((e.clientY - rect.top) / rect.height) * 100;
                        setZoomOrigin({ x, y });
                      }}
                      aria-label={`View ${product.name} full screen`}
                      className="relative block aspect-square w-full cursor-zoom-in overflow-hidden rounded-2xl border border-zinc-200 bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900"
                    >
                      <Image
                        src={activeImageUrl}
                        alt={product.name}
                        fill
                        sizes="(max-width: 1024px) 100vw, 50vw"
                        style={{
                          transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                        }}
                        className={`object-cover transition-transform duration-200 ease-out ${
                          isZoomed ? 'scale-150' : 'scale-100'
                        }`}
                      />
                    </button>

                    <Dialog open={isImageDialogOpen} onOpenChange={setIsImageDialogOpen}>
                      <DialogContent className="max-h-[95vh] w-full max-w-5xl border-zinc-800 bg-zinc-950 p-3 sm:p-4">
                        <DialogTitle className="sr-only">{product.name}</DialogTitle>
                        <button
                          type="button"
                          onClick={() => setIsImageDialogOpen(false)}
                          aria-label="Close full screen image"
                          className="absolute right-5 top-5 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900/90 text-zinc-100 transition-colors hover:bg-zinc-800 hover:text-white"
                        >
                          <X className="h-4 w-4" />
                        </button>
                        <div className="relative h-[80vh] w-full overflow-hidden rounded-xl bg-zinc-950">
                          <Image
                            src={activeImageUrl}
                            alt={product.name}
                            fill
                            sizes="95vw"
                            className="object-contain"
                          />
                        </div>
                      </DialogContent>
                    </Dialog>
                  </>
                );
              })()}
              {product.images.filter((img) => img.trim().length > 0).length > 1 && (
                <div className="flex gap-3">
                  {product.images.map((img, idx) =>
                    img.trim() ? (
                      <button
                        key={`${img}-${idx}`}
                        type="button"
                        onClick={() => {
                          setSelectedImage(idx);
                          setPreferGalleryImage(true);
                        }}
                        className={`relative h-20 w-20 overflow-hidden rounded-xl border-2 ${
                          (preferGalleryImage || !selectedVariant?.ImageUrl) && selectedImage === idx
                            ? 'border-zinc-900'
                            : 'border-transparent'
                        }`}
                      >
                        <Image src={img} alt="" fill sizes="80px" className="object-cover" />
                      </button>
                    ) : null,
                  )}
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
              <div className="mt-2">
                <StarRating
                  value={reviewsQuery.data?.averageRating ?? product.averageRating ?? 0}
                  count={reviewsQuery.data?.totalReviews ?? product.reviewCount ?? 0}
                  size="sm"
                  showValue
                />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <p className="text-2xl font-bold text-zinc-900">
                  {formatCurrency(
                    getDiscountedPrice(
                      selectedVariant?.price ?? product.basePrice,
                      product.discountPercent ?? 0,
                    ),
                  )}
                </p>
                {(product.discountPercent ?? 0) > 0 && (
                  <>
                    <span className="text-base text-zinc-400 line-through">
                      {formatCurrency(selectedVariant?.price ?? product.basePrice)}
                    </span>
                    <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                      -{product.discountPercent}% OFF
                    </span>
                  </>
                )}
              </div>

              <p className="mt-4 text-sm leading-6 text-zinc-600">{product.description}</p>

              <div className="mt-6 border-t border-zinc-100 pt-6">
                <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Select Variant
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {product.variants.map((variant) => {
                    const variantImage = variant.ImageUrl?.trim();
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => handleSelectVariant(variant)}
                        className={`inline-flex items-center gap-2 rounded-xl border py-1.5 text-sm font-medium transition ${
                          variantImage ? 'pl-1.5 pr-3.5' : 'px-4 py-2'
                        } ${
                          selectedVariant?.id === variant.id
                            ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                            : 'border-zinc-300 bg-white text-zinc-800 hover:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-500'
                        }`}
                      >
                        {variantImage && (
                          <span className="relative h-6 w-6 shrink-0 overflow-hidden rounded-md bg-zinc-100">
                            <Image
                              src={variantImage}
                              alt=""
                              fill
                              sizes="24px"
                              className="object-cover"
                            />
                          </span>
                        )}
                        {variant.name}
                      </button>
                    );
                  })}
                </div>

                {selectedVariant && (
                  <div className="mt-4 flex items-center gap-3 text-sm">
                    <span className="text-zinc-500">SKU: {selectedVariant.sku}</span>
                    {maxStock <= 5 && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          maxStock > 0
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {maxStock > 0 ? 'Low Stock' : 'Out of Stock'}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-zinc-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(0,0,0,0.06)] sm:static sm:mt-6 sm:gap-4 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none">
                <QuantityStepper
                  value={quantity}
                  min={1}
                  max={maxStock > 0 ? maxStock : 1}
                  onChange={setQuantity}
                  size="md"
                />

                <Button
                  type="button"
                  size="lg"
                  disabled={!selectedVariant || maxStock === 0}
                  onClick={() => void handleAddToCart()}
                  className="flex-1"
                >
                  <ShoppingBag className="h-4 w-4" />
                  {maxStock === 0 ? 'Out of Stock' : 'Add to Cart'}
                </Button>
              </div>

              {cartError && (
                <p className="mt-3 text-sm font-medium text-red-600">{cartError}</p>
              )}

              {addedNotice && (
                <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  Added {addedNotice.quantity} × {addedNotice.variantName}
                </p>
              )}

              <div className="mt-6 flex items-center gap-3 rounded-xl bg-zinc-50 p-4 text-sm text-zinc-700">
                <Banknote className="h-5 w-5 shrink-0 text-emerald-700" />
                <span>Pay with Cash on Delivery or online via PayBridge at checkout.</span>
              </div>
            </div>
          </div>
        )}

        {product && (
          <section className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-zinc-700" />
                <h2 className="text-lg font-semibold text-zinc-900">Write a Review</h2>
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                Share your star rating and comment about {product.name}.
              </p>

              <form noValidate onSubmit={reviewForm.handleSubmit(handleSubmitReview)} className="mt-4 space-y-4">
                <StatusAlert message={reviewError} />
                <StatusAlert message={reviewSuccess} variant="success" />

                <div className="space-y-1.5">
                  <Label>Star Rating</Label>
                  <div>
                    <StarRating
                      value={reviewRating}
                      size="lg"
                      interactive
                      onChange={(rating) => reviewForm.setValue('rating', rating)}
                    />
                  </div>
                  {reviewForm.formState.errors.rating && (
                    <p className="text-xs text-red-600">
                      {reviewForm.formState.errors.rating.message}
                    </p>
                  )}
                </div>

                {!user && (
                  <div className="space-y-1.5">
                    <Label htmlFor="review-author">Your Name</Label>
                    <Input
                      id="review-author"
                      type="text"
                      placeholder="Enter your name"
                      {...reviewForm.register('author')}
                    />
                    {reviewForm.formState.errors.author && (
                      <p className="text-xs text-red-600">
                        {reviewForm.formState.errors.author.message}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="review-comment">Comment</Label>
                  <Textarea
                    id="review-comment"
                    rows={3}
                    placeholder="Enter your review comment"
                    {...reviewForm.register('comment')}
                  />
                  {reviewForm.formState.errors.comment && (
                    <p className="text-xs text-red-600">
                      {reviewForm.formState.errors.comment.message}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  loading={reviewForm.formState.isSubmitting}
                  loadingText="Posting..."
                  className="w-full"
                >
                  Post Review
                </Button>
              </form>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-6 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-zinc-900">Customer Reviews</h2>
                  <p className="text-xs text-zinc-500">
                    Ratings and comments from shoppers
                  </p>
                </div>
                <StarRating
                  value={reviewsQuery.data?.averageRating ?? product.averageRating ?? 0}
                  count={reviewsQuery.data?.totalReviews ?? product.reviewCount ?? 0}
                  size="md"
                  showValue
                />
              </div>

              {reviewsQuery.isLoading ? (
                <ReviewListSkeleton count={3} />
              ) : (reviewsQuery.data?.reviews ?? []).length === 0 ? (
                <p className="mt-6 text-sm text-zinc-500">
                  No reviews yet. Be the first to rate and comment on this product!
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-zinc-100">
                  {(reviewsQuery.data?.reviews ?? []).map((rev) => (
                    <li key={rev.id} className="py-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="text-sm font-semibold text-zinc-900">
                            {rev.author}
                          </span>
                          <StarRating value={rev.rating} size="sm" />
                        </div>
                        <span className="text-xs text-zinc-400">
                          {new Date(rev.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-zinc-700">{rev.comment}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default function ProductDetailPage() {
  return (
    <Suspense
      fallback={<Loader fullScreen label="Loading product..." />}
    >
      <ProductDetailContent />
    </Suspense>
  );
}
