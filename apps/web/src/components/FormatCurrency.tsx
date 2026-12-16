import { formatCurrency } from '@/lib/currency';

export interface FormatCurrencyProps {
  value: string | number;
  className?: string;
}

export function FormatCurrency({ value, className }: FormatCurrencyProps) {
  return <span className={className}>{formatCurrency(value)}</span>;
}
