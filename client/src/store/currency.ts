import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CurrencyCode } from '@/types/currency';

// First-visit guess from the device's time zone (no location service needed)
function guessCurrency(): CurrencyCode {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (zone === 'Africa/Lagos') return 'NGN';
  if (zone === 'Europe/London') return 'GBP';
  return 'USD';
}

type CurrencyState = {
  currency: CurrencyCode;
  setCurrency: (code: CurrencyCode) => void;
};

export const useCurrency = create<CurrencyState>()(
  persist(
    (set) => ({
      currency: guessCurrency(),
      setCurrency: (currency) => set({ currency }),
    }),
    { name: 'gbgh-currency' },
  ),
);