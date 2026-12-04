import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const MAX_PER_LINE = 10;

// What the browser stores: ids and quantities, plus the price seen when adding
// (only used to tell the shopper if the price changed — never to charge).
export type CartItem = {
  variantId: number;
  quantity: number;
  priceKoboAtAdd: number;
};

type CartState = {
  items: CartItem[];
  drawerOpen: boolean;
  add: (variantId: number, priceKobo: number) => void;
  setQuantity: (variantId: number, quantity: number) => void;
  remove: (variantId: number) => void;
  acceptPrice: (variantId: number, priceKobo: number) => void;
  clear: () => void;
  closeDrawer: () => void;
};

// create() makes a store any component can read with useCart(...).
// persist() saves it to localStorage under "gbgh-cart" so it survives refreshes.
export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      drawerOpen: false,

      add: (variantId, priceKobo) =>
        set((state) => {
          const existing = state.items.find((i) => i.variantId === variantId);
          const items = existing
            ? state.items.map((i) =>
                i.variantId === variantId ? { ...i, quantity: Math.min(i.quantity + 1, MAX_PER_LINE) } : i,
              )
            : [...state.items, { variantId, quantity: 1, priceKoboAtAdd: priceKobo }];
          return { items, drawerOpen: true }; // open the bag so the shopper sees it worked
        }),

      setQuantity: (variantId, quantity) =>
        set((state) => ({
          items: state.items.map((i) => (i.variantId === variantId ? { ...i, quantity } : i)),
        })),

      remove: (variantId) =>
        set((state) => ({ items: state.items.filter((i) => i.variantId !== variantId) })),

      acceptPrice: (variantId, priceKobo) =>
        set((state) => ({
          items: state.items.map((i) => (i.variantId === variantId ? { ...i, priceKoboAtAdd: priceKobo } : i)),
        })),

      clear: () => set({ items: [] }),
      closeDrawer: () => set({ drawerOpen: false }),
    }),
    {
      name: 'gbgh-cart',
      partialize: (state) => ({ items: state.items }), // save the items, not whether the drawer is open
    },
  ),
);