import { create } from "zustand";
import { persist } from "zustand/middleware";

export const MAX_PER_LINE = 10;

export type CartItem = {
  variantId: number;
  quantity: number;
  priceKoboAtAdd: number;
};

type CartState = {
  items: CartItem[];
  ownerId: number | null; // the account this bag is synced with; null = guest bag
  drawerOpen: boolean;
  add: (variantId: number, priceKobo: number) => void;
  addMany: (lines: { variantId: number; quantity: number; priceKobo: number }[]) => void;
  setQuantity: (variantId: number, quantity: number) => void;
  remove: (variantId: number) => void;
  acceptPrice: (variantId: number, priceKobo: number) => void;
  replaceItems: (items: CartItem[], ownerId: number) => void;
  clear: () => void;
  closeDrawer: () => void;
  emptyItems: () => void;
};

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      ownerId: null,
      drawerOpen: false,

      add: (variantId, priceKobo) =>
        set((state) => {
          const existing = state.items.find((i) => i.variantId === variantId);
          const items = existing
            ? state.items.map((i) =>
                i.variantId === variantId
                  ? { ...i, quantity: Math.min(i.quantity + 1, MAX_PER_LINE) }
                  : i,
              )
            : [
                ...state.items,
                { variantId, quantity: 1, priceKoboAtAdd: priceKobo },
              ];
          return { items, drawerOpen: true };
        }),

      // A whole setup at once: lines already in the bag go up, new ones are added
      addMany: (lines) =>
        set((state) => {
          let items = state.items;
          for (const line of lines) {
            const existing = items.find((i) => i.variantId === line.variantId);
            items = existing
              ? items.map((i) =>
                  i.variantId === line.variantId ? { ...i, quantity: Math.min(i.quantity + line.quantity, MAX_PER_LINE) } : i,
                )
              : [...items, { variantId: line.variantId, quantity: Math.min(line.quantity, MAX_PER_LINE), priceKoboAtAdd: line.priceKobo }];
          }
          return { items, drawerOpen: true };
        }),

      setQuantity: (variantId, quantity) =>
        set((state) => ({
          items: state.items.map((i) =>
            i.variantId === variantId ? { ...i, quantity } : i,
          ),
        })),

      remove: (variantId) =>
        set((state) => ({
          items: state.items.filter((i) => i.variantId !== variantId),
        })),

      acceptPrice: (variantId, priceKobo) =>
        set((state) => ({
          items: state.items.map((i) =>
            i.variantId === variantId ? { ...i, priceKoboAtAdd: priceKobo } : i,
          ),
        })),

      replaceItems: (items, ownerId) => set({ items, ownerId }),
      clear: () => set({ items: [], ownerId: null }),
      emptyItems: () => set({ items: [] }), // empties the bag but keeps it linked to the account
      closeDrawer: () => set({ drawerOpen: false }),
    }),
    {
      name: "gbgh-cart",
      partialize: (state) => ({ items: state.items, ownerId: state.ownerId }),
    },
  ),
);
