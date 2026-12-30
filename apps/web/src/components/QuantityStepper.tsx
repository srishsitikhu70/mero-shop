'use client';

import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface QuantityStepperProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (nextValue: number) => void;
  size?: 'sm' | 'md';
}

export function QuantityStepper({
  value,
  min = 1,
  max,
  onChange,
  size = 'sm',
}: QuantityStepperProps) {
  const canDecrease = value > min;
  const canIncrease = max === undefined || value < max;

  return (
    <div
      className={
        size === 'md'
          ? 'inline-flex h-11 shrink-0 items-center overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900'
          : 'inline-flex items-center rounded-lg border border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900'
      }
    >
      <Button
        type="button"
        variant="ghost"
        size={size === 'sm' ? 'icon-sm' : 'icon'}
        disabled={!canDecrease}
        onClick={() => onChange(value - 1)}
        aria-label="Decrease quantity"
        className={size === 'md' ? 'h-full w-10 rounded-none' : undefined}
      >
        <Minus className="h-3.5 w-3.5" />
      </Button>
      <span className="min-w-8 text-center text-sm font-medium text-zinc-900 dark:text-zinc-100">
        {value}
      </span>
      <Button
        type="button"
        variant="ghost"
        size={size === 'sm' ? 'icon-sm' : 'icon'}
        disabled={!canIncrease}
        onClick={() => onChange(value + 1)}
        aria-label="Increase quantity"
        className={size === 'md' ? 'h-full w-10 rounded-none' : undefined}
      >
        <Plus className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
