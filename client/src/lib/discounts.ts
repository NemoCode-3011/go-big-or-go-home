import { formatMoney } from '@/lib/money';
import type { Discount } from '@/types/admin';

// "10% off" / "₦5,000 off", plus the minimum order if there is one
export function describeDiscount(d: Pick<Discount, 'type' | 'value' | 'minSubtotalKobo'>) {
  const off = d.type === 'percentage' ? `${d.value}% off` : `${formatMoney(d.value, 'NGN')} off`;
  return d.minSubtotalKobo > 0 ? `${off} orders over ${formatMoney(d.minSubtotalKobo, 'NGN')}` : off;
}

export const toLocalInput = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
export const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : null);