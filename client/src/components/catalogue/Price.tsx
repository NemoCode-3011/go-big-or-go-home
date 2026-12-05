import { useMoney } from '@/hooks/useMoney';

type PriceProps = {
  kobo: number;
  compareAtKobo?: number | null;
  from?: boolean;
  size?: 'md' | 'lg';
};

export default function Price({ kobo, compareAtKobo, from = false, size = 'md' }: PriceProps) {
  const { format } = useMoney();
  const onSale = compareAtKobo != null && compareAtKobo > kobo;

  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <span className={size === 'lg' ? 'text-2xl font-semibold' : 'font-semibold'}>
        {from && <span className="text-sm font-normal text-muted">From </span>}
        {format(kobo)}
      </span>
      {onSale && <s className="text-sm text-muted">{format(compareAtKobo)}</s>}
    </p>
  );
}