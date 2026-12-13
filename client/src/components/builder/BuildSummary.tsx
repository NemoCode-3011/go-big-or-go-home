import Button from '@/components/ui/Button';
import { useMoney } from '@/hooks/useMoney';
import { useCart } from '@/store/cart';
import type { BuildCheck } from '@/types/builder';

type BuildSummaryProps = { check: BuildCheck; updating: boolean };

export default function BuildSummary({ check, updating }: BuildSummaryProps) {
  const { format } = useMoney();
  const addMany = useCart((s) => s.addMany);

  const errors = check.issues.filter((i) => i.severity === 'error').length;
  const warnings = check.issues.length - errors;
  const itemCount = check.picks.reduce((sum, p) => sum + p.quantity, 0);

  // Each part goes in the bag as its own line, so the usual checkout handles stock and prices
  const addToBag = () =>
    addMany(check.picks.map((p) => ({ variantId: p.variantId, quantity: p.quantity, priceKobo: p.priceKobo })));

  return (
    <div className="rounded-card bg-white p-5 shadow-card">
      <h2 className="text-title font-semibold">Your setup</h2>
      <p className="mt-1 text-sm text-muted">
        {itemCount === 0 ? 'Nothing picked yet.' : `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`}
      </p>

      <p className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
        <span className="text-muted">Total</span>
        <span className="text-2xl font-semibold" aria-live="polite">
          {format(check.totalKobo)}
        </span>
      </p>

      <div className="mt-4 space-y-1 text-sm" aria-live="polite">
        {check.missing.length > 0 && <p>Still needed: {check.missing.join(', ')}.</p>}
        {errors > 0 && (
          <p className="text-error">
            {errors} {errors === 1 ? 'part doesn’t' : 'parts don’t'} fit. The details are on each part.
          </p>
        )}
        {warnings > 0 && errors === 0 && (
          <p className="text-warning">It all works, with {warnings === 1 ? 'one note' : `${warnings} notes`} worth a look.</p>
        )}
        {check.canAdd && warnings === 0 && <p className="text-success">Everything fits.</p>}
      </div>

      <Button onClick={addToBag} disabled={!check.canAdd || updating} className="mt-5 w-full">
        Add setup to bag
      </Button>
      <p className="mt-3 text-xs text-muted">Prices are checked again at checkout. Delivery is worked out there too.</p>
    </div>
  );
}
