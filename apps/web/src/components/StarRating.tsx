'use client';

import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StarRatingProps {
  value: number;
  count?: number;
  size?: 'sm' | 'md' | 'lg';
  interactive?: boolean;
  onChange?: (rating: number) => void;
  showValue?: boolean;
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'h-3.5 w-3.5',
  md: 'h-4 w-4',
  lg: 'h-5 w-5',
} as const;

export function StarRating({
  value,
  count,
  size = 'md',
  interactive = false,
  onChange,
  showValue = false,
  className,
}: StarRatingProps) {
  const iconSize = SIZE_CLASSES[size];

  return (
    <div className={cn('inline-flex items-center gap-1.5', className)}>
      <div className="inline-flex items-center gap-0.5" role={interactive ? 'radiogroup' : undefined}>
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= value;
          if (interactive && onChange) {
            return (
              <button
                key={star}
                type="button"
                role="radio"
                aria-checked={star === value}
                aria-label={`Rate ${star} out of 5 stars`}
                onClick={() => onChange(star)}
                className="rounded p-0.5 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
              >
                <Star
                  className={cn(
                    iconSize,
                    filled
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-zinc-300 dark:text-zinc-600',
                  )}
                />
              </button>
            );
          }

          const fillPercent = Math.max(0, Math.min(100, (value - (star - 1)) * 100));

          return (
            <span key={star} className={cn('relative inline-block shrink-0', iconSize)}>
              <Star
                className={cn(
                  iconSize,
                  'text-zinc-300 dark:text-zinc-600',
                )}
              />
              {fillPercent > 0 && (
                <span
                  className="pointer-events-none absolute inset-y-0 left-0 overflow-hidden"
                  style={{ width: `${fillPercent}%` }}
                >
                  <Star className={cn(iconSize, 'fill-amber-400 text-amber-400')} />
                </span>
              )}
            </span>
          );
        })}
      </div>

      {showValue && value > 0 && (
        <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
          {value.toFixed(1)}
        </span>
      )}

      {count !== undefined && (
        <span className="text-xs text-zinc-500">
          ({count} {count === 1 ? 'review' : 'reviews'})
        </span>
      )}
    </div>
  );
}
