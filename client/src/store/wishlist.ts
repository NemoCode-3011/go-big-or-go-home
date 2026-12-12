import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type WishlistState = {
  productIds: number[]; // newest first
  ownerId: number | null; // the account this list is synced with; null = a guest's list
  toggle: (productId: number) => void;
  replace: (productIds: number[], ownerId: number) => void;
  clear: () => void;
};

// Kept in the browser for everyone, like the bag. For signed-in customers WishlistSync
// also saves it to their account, so it follows them to other devices.
export const useWishlist = create<WishlistState>()(
  persist(
    (set) => ({
      productIds: [],
      ownerId: null,
      toggle: (productId) =>
        set((state) => ({
          productIds: state.productIds.includes(productId)
            ? state.productIds.filter((id) => id !== productId)
            : [productId, ...state.productIds],
        })),
      replace: (productIds, ownerId) => set({ productIds, ownerId }),
      clear: () => set({ productIds: [], ownerId: null }),
    }),
    { name: 'gbgh-wishlist' },
  ),
);
