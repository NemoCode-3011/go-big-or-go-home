import { useEffect, useRef } from 'react';
import { apiGet, apiPost, apiPut } from '@/lib/api';
import { useMe } from '@/hooks/useAuth';
import { useWishlist } from '@/store/wishlist';

// Same idea as CartSync: load the saved list when someone signs in, then save changes.
export default function WishlistSync() {
  const { data } = useMe();
  const userId = data?.data?.id;
  const productIds = useWishlist((s) => s.productIds);
  const ready = useRef(false); // true once the list has been loaded for this user

  // 1. A user appears (sign-in, sign-up or page load)
  useEffect(() => {
    ready.current = false;
    if (!userId) return;

    let cancelled = false;
    const { productIds: local, ownerId, replace } = useWishlist.getState();

    // A guest's hearts get merged in; a list already linked to this account just reloads
    const request =
      ownerId === null && local.length > 0
        ? apiPost<{ data: number[] }>('/wishlist/merge', { productIds: local })
        : apiGet<{ data: number[] }>('/wishlist');

    request
      .then((res) => {
        if (cancelled) return;
        replace(res.data, userId);
        ready.current = true;
      })
      .catch(() => {
        ready.current = true; // keep working with the local list
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // 2. Save changes, 600ms after the last tap, so quick taps become one request
  useEffect(() => {
    if (!userId || !ready.current) return;
    const timer = setTimeout(() => {
      apiPut('/wishlist', { productIds }).catch(() => {
        // Not fatal: the next change or page load syncs again
      });
    }, 600);
    return () => clearTimeout(timer);
  }, [productIds, userId]);

  return null;
}
