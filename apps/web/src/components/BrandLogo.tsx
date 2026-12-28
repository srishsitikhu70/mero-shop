'use client';

import Image from 'next/image';
import { useStoreSettings } from '@/components/StoreSettingsProvider';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  inverted?: boolean;
  name?: string;
  logoUrl?: string | null;
  className?: string;
}

const SIZE_MAP = {
  sm: { icon: 'h-6 w-6', px: 24, text: 'text-base' },
  md: { icon: 'h-7 w-7', px: 28, text: 'text-lg' },
  lg: { icon: 'h-9 w-9', px: 36, text: 'text-xl' },
} as const;

export function BrandLogo({
  size = 'md',
  showText = true,
  inverted = false,
  name,
  logoUrl,
  className,
}: BrandLogoProps) {
  const settings = useStoreSettings();
  const displayName = (name ?? settings.storeName).trim() || 'Mero Shop';
  const displayLogoUrl = logoUrl !== undefined ? logoUrl : settings.logoUrl;
  const { icon, px, text } = SIZE_MAP[size];

  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      {displayLogoUrl ? (
        <Image
          src={displayLogoUrl}
          alt={displayName}
          width={px}
          height={px}
          className={cn(icon, 'shrink-0 rounded-lg object-contain')}
        />
      ) : (
        <svg
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className={cn(icon, 'shrink-0')}
        >
          <rect
            width="40"
            height="40"
            rx="10"
            className={inverted ? 'fill-zinc-100' : 'fill-zinc-900 dark:fill-zinc-100'}
          />
          <path
            d="M14 14V12C14 8.68629 16.6863 6 20 6C23.3137 6 26 8.68629 26 12V14"
            stroke="#10b981"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <rect
            x="9"
            y="14"
            width="22"
            height="19"
            rx="4"
            className={
              inverted
                ? 'fill-zinc-900 stroke-zinc-900'
                : 'fill-zinc-800 stroke-white dark:fill-zinc-900 dark:stroke-zinc-900'
            }
            strokeWidth="2"
          />
          <path
            d="M14.5 27V20L20 24.5L25.5 20V27"
            stroke="#10b981"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {showText && (
        <span
          className={cn(
            'font-bold tracking-tight',
            inverted ? 'text-zinc-50' : 'text-zinc-900 dark:text-zinc-100',
            text,
          )}
        >
          {displayName}
        </span>
      )}
    </span>
  );
}
