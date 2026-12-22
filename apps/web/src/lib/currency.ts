export function formatCurrency(value: string | number): string {
  const num = Number(value);
  const safe = Number.isFinite(num) ? num : 0;
  return `Rs. ${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
