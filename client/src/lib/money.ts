
const naira = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

// 115000000 kobo → "₦1,150,000"
export function formatNaira(kobo: number): string {
  return naira.format(kobo / 100);
}