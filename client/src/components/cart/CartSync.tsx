import { useEffect, useRef } from 'react';
import { apiGet, apiPost, apiPut } from '@/lib/api';
import { useMe } from '@/hooks/useAuth';
import { useCart } from '@/store/cart';
import type { CartItem } from '@/store/cart';

export default function CartSync() {
  const { data } = useMe();
  const userId = data?.data?.id;
  const items = useCart((s) => s.items);
  const ready = useRef(false); // true once the bag has been loaded for this user

  // 1. A user appears (sign-in, sign-up or page load)
  useEffect(() => {
    ready.current = false;
    if (!userId) return;

    let cancelled = false; // ignore the answer if the user changes before it arrives
    const { items: local, ownerId, replaceItems } = useCart.getState();

    // A guest bag gets merged in. A bag already linked to this account just reloads from the server
    // (merging again would double every quantity).
    const request =
      ownerId === null && local.length > 0
        ? apiPost<{ data: CartItem[] }>('/cart/merge', { items: local })
        : apiGet<{ data: CartItem[] }>('/cart');

    request
      .then((res) => {
        if (cancelled) return;
        replaceItems(res.data, userId);
        ready.current = true;
      })
      .catch(() => {
        ready.current = true; // keep working with the local bag
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // 2. Save changes, 600ms after the last one (debounce): 5 quick taps = 1 request
  useEffect(() => {
    if (!userId || !ready.current) return;
    const timer = setTimeout(() => {
      apiPut('/cart', { items }).catch(() => {
        // Not fatal: the next change or page load will sync again
      });
    }, 600);
    return () => clearTimeout(timer); // a new change cancels the pending save
  }, [items, userId]);

  return null;
}