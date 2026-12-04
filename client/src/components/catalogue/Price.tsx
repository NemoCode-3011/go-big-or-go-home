import { formatNaira } from '@/lib/money';

type PriceProps = {
  kobo: number;
  compareAtKobo?: number | null; // previous price, shown crossed out when higher
  from?: boolean; // show "From" when variants have different prices
  size?: 'md' | 'lg';
};

export default function Price({ kobo, compareAtKobo, from = false, size = 'md' }: PriceProps) {
  const onSale = compareAtKobo != null && compareAtKobo > kobo;

  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <span className={size === 'lg' ? 'text-2xl font-semibold' : 'font-semibold'}>
        {from && <span className="text-sm font-normal text-muted">From </span>}
        {formatNaira(kobo)}
      </span>
      {onSale && <s className="text-sm text-muted">{formatNaira(compareAtKobo)}</s>}
    </p>
  );
}