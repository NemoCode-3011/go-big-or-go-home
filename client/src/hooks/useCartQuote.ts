import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiPost } from '@/lib/api';
import { useCart } from '@/store/cart';
import { useCurrency } from '@/store/currency';
import type { Quote } from '@/types/cart';

type QuoteOptions = {
  currency?: string; // defaults to the shopper's chosen currency
  state?: string;
  discountCode?: string;
};

export function useCartQuote(options: QuoteOptions = {}) {
  const items = useCart((s) => s.items);
  const displayCurrency = useCurrency((s) => s.currency);
  const currency = options.currency ?? displayCurrency;

  const query = useQuery({
    queryKey: [
      'cart-quote',
      items.map((i) => [i.variantId, i.quantity]),
      currency,
      options.state ?? null,
      options.discountCode ?? null,
    ],
    queryFn: () =>
      apiPost<{ data: Quote }>('/cart/quote', {
        items: items.map(({ variantId, quantity }) => ({ variantId, quantity })),
        currency,
        state: options.state || undefined,
        discountCode: options.discountCode || undefined,
      }),
    enabled: items.length > 0,
    placeholderData: keepPreviousData,
  });

  return { items, quote: query.data?.data, query };
}