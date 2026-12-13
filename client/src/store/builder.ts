import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Base, BuildPick } from '@/types/builder';

type BuilderState = {
  base: Base;
  complete: boolean;
  // Each kind of setup keeps its own picks, so switching to PC and back loses nothing
  picks: Record<Base, BuildPick[]>;
  setBase: (base: Base) => void;
  setComplete: (complete: boolean) => void;
  choose: (slot: string, variantId: number, max: number) => void;
  remove: (slot: string, variantId: number) => void;
  setQuantity: (slot: string, variantId: number, quantity: number) => void;
  load: (picks: BuildPick[]) => void;
  reset: () => void;
};

// The setup being built lives in this browser only. The server checks it on every change.
export const useBuilder = create<BuilderState>()(
  persist(
    (set) => ({
      base: 'console',
      complete: false,
      picks: { console: [], pc: [] },

      setBase: (base) => set({ base }),
      setComplete: (complete) => set({ complete }),

      choose: (slot, variantId, max) =>
        set((state) => {
          const current = state.picks[state.base];
          const inSlot = current.filter((p) => p.slot === slot);
          if (inSlot.some((p) => p.variantId === variantId)) return state;

          // One-per-slot parts swap; slots that take several just add, up to the limit
          let next: BuildPick[];
          if (max === 1) next = [...current.filter((p) => p.slot !== slot), { slot, variantId, quantity: 1 }];
          else if (inSlot.length < max) next = [...current, { slot, variantId, quantity: 1 }];
          else return state;

          return { picks: { ...state.picks, [state.base]: next } };
        }),

      remove: (slot, variantId) =>
        set((state) => ({
          picks: {
            ...state.picks,
            [state.base]: state.picks[state.base].filter((p) => !(p.slot === slot && p.variantId === variantId)),
          },
        })),

      setQuantity: (slot, variantId, quantity) =>
        set((state) => ({
          picks: {
            ...state.picks,
            [state.base]: state.picks[state.base].map((p) =>
              p.slot === slot && p.variantId === variantId ? { ...p, quantity } : p,
            ),
          },
        })),

      // Swaps in a whole setup (an AI suggestion, or putting the old one back)
      load: (picks) => set((state) => ({ picks: { ...state.picks, [state.base]: picks } })),

      reset: () => set((state) => ({ picks: { ...state.picks, [state.base]: [] } })),
    }),
    { name: 'gbgh-build' },
  ),
);
