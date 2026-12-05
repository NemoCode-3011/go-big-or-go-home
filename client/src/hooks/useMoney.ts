import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';
import { formatMoney, koboTo } from '@/lib/money';
import { useCurrency } from '@/store/currency';
import type { Currency } from '@/types/currency';

const NGN: Currency = { code: 'NGN', name: 'Nigerian naira', symbol: '₦', ngnPerUnit: 1, canCharge: true };

export function useCurrencies() {
  return useQuery({
    queryKey: ['currencies'],
    queryFn: () => apiGet<{ data: Currency[] }>('/currencies'),
    staleTime: 10 * 60_000, // rates rarely change; refresh every 10 minutes at most
  });
}

// Formats naira prices in the shopper's chosen currency.
// GBP gets "≈" because we can't charge in it.
export function useMoney() {
  const code = useCurrency((s) => s.currency);
  const { data } = useCurrencies();
  const rate = data?.data.find((c) => c.code === code) ?? NGN;

  return {
    currency: rate,
    format: (kobo: number) => `${rate.canCharge ? '' : '≈ '}${formatMoney(koboTo(rate, kobo), rate.code)}`,
  };
}