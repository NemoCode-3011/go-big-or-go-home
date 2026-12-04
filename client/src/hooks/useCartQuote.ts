import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiPost } from '@/lib/api';
import { useCart } from '@/store/cart';
import type { Quote } from '@/types/cart';

// Sends the stored bag to the server and returns the server's priced version.
// A custom hook = a function starting with "use" that combines other hooks.
export function useCartQuote() {
  const items = useCart((s) => s.items);

  const query = useQuery({
    // Refetch whenever an id or quantity changes
    queryKey: ['cart-quote', items.map((i) => [i.variantId, i.quantity])],
    queryFn: () =>
      apiPost<{ data: Quote }>('/cart/quote', {
        items: items.map(({ variantId, quantity }) => ({ variantId, quantity })),
      }),
    enabled: items.length > 0, // no request for an empty bag
    placeholderData: keepPreviousData,
  });

  return { items, quote: query.data?.data, query };
}