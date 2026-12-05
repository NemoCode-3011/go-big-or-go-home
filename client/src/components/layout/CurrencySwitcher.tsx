import { useId } from 'react';
import { useCurrencies } from '@/hooks/useMoney';
import { useCurrency } from '@/store/currency';
import type { CurrencyCode } from '@/types/currency';

type CurrencySwitcherProps = {
  className?: string;
  showLabel?: boolean;
};

export default function CurrencySwitcher({ className = '', showLabel = false }: CurrencySwitcherProps) {
  const id = useId();
  const currency = useCurrency((s) => s.currency);
  const setCurrency = useCurrency((s) => s.setCurrency);
  const { data } = useCurrencies();
  const options = data?.data ?? [{ code: 'NGN', symbol: '₦' }];

  return (
    <div className={className}>
      <label htmlFor={id} className={showLabel ? 'mb-1.5 block text-sm font-semibold' : 'sr-only'}>
        Currency
      </label>
      <select
        id={id}
        value={currency}
        onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
        className="h-11 rounded-full border border-line bg-white px-3 text-sm font-semibold text-navy"
      >
        {options.map((c) => (
          <option key={c.code} value={c.code}>
            {c.symbol} {c.code}
          </option>
        ))}
      </select>
    </div>
  );
}