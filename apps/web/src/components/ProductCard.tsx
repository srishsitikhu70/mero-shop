import Image from 'next/image';
import Link from 'next/link';
import { StarRating } from '@/components/StarRating';
import { getDiscountedPrice, type Product } from '@/lib/catalog';
import { formatCurrency } from '@/lib/currency';

export function ProductCard({ product }: { product: Product }) {
  const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);
  const discountPercent = product.discountPercent ?? 0;
  const finalPrice = getDiscountedPrice(product.basePrice, discountPercent);
  const imageUrl =
    product.images.find((url) => url.trim().length > 0) ??
    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80';

  return (
    <Link
      href={`/products/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-zinc-300 hover:shadow-lg"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-100">
        <Image
          src={imageUrl}
          alt={product.name}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-110"
        />
        <span className="absolute left-3 top-3 z-10 rounded-full bg-white/95 px-2.5 py-1 text-xs font-medium text-zinc-800 shadow-sm ring-1 ring-black/5 dark:bg-zinc-900/95 dark:text-zinc-100 dark:ring-white/10">
          {product.category.name}
        </span>
        {discountPercent > 0 && (
          <span className="absolute right-3 top-3 z-10 rounded-full bg-red-600 px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
            -{discountPercent}%
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h3 className="text-base font-semibold text-zinc-900 group-hover:underline">
            {product.name}
          </h3>
          {(product.reviewCount ?? 0) > 0 && (
            <StarRating
              value={product.averageRating ?? 0}
              count={product.reviewCount}
              size="sm"
              showValue
              className="mt-1"
            />
          )}
          <p className="mt-1 line-clamp-2 text-sm text-zinc-600">{product.description}</p>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 pt-2">
          <div className="flex flex-wrap items-baseline gap-1.5">
            <span className="text-base font-bold text-zinc-900">
              {formatCurrency(finalPrice)}
            </span>
            {discountPercent > 0 && (
              <span className="text-xs text-zinc-400 line-through">
                {formatCurrency(product.basePrice)}
              </span>
            )}
          </div>
          {totalStock <= 5 && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                totalStock > 0
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {totalStock > 0 ? 'Low stock' : 'Out of stock'}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
