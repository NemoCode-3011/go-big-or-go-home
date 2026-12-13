import { useState } from 'react';
import Button from '@/components/ui/Button';
import { useMoney } from '@/hooks/useMoney';
import { useCart } from '@/store/cart';
import type { BuildCheck } from '@/types/builder';
import { TONE_DOT, loadoutStatus } from './loadoutStatus';

type BuildSummaryProps = { check: BuildCheck; updating: boolean };

// The loadout bar: how far along the setup is, whether it fits, the total and the button
export default function BuildSummary({ check, updating }: BuildSummaryProps) {
  const { format } = useMoney();
  const addMany = useCart((s) => s.addMany);
  const status = loadoutStatus(check);
  const itemCount = check.picks.reduce((sum, p) => sum + p.quantity, 0);

  // The moment the setup becomes complete, "Setup complete" plays once.
  // Each new completion bumps the key, which replays the animation.
  const [wasReady, setWasReady] = useState(check.canAdd);
  const [celebration, setCelebration] = useState(0);
  if (check.canAdd !== wasReady) {
    setWasReady(check.canAdd);
    if (check.canAdd) setCelebration((n) => n + 1);
  }

  // Each part goes in the bag as its own line, so the usual checkout handles stock and prices
  const addToBag = () =>
    addMany(check.picks.map((p) => ({ variantId: p.variantId, quantity: p.quantity, priceKobo: p.priceKobo })));

  return (
    <div
      className={`relative overflow-hidden rounded-card bg-white p-5 shadow-card transition ${
        check.canAdd ? 'ring-2 ring-sky' : ''
      }`}
    >
      {celebration > 0 && check.canAdd && (
        <div
          key={celebration}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 grid animate-complete place-items-center bg-navy text-ice motion-reduce:hidden"
        >
          <p className="font-display text-4xl font-black uppercase italic">
            Setup <span className="text-sky">complete</span>
          </p>
        </div>
      )}

      <h2 className="font-display text-2xl font-black uppercase italic">Your loadout</h2>

      {/* Progress through the parts the setup needs, one segment each */}
      <div className="mt-4 flex items-center justify-between text-sm">
        <span className="font-semibold">
          {status.neededDone} of {status.neededTotal} needed {status.neededTotal === 1 ? 'part' : 'parts'}
        </span>
        <span className="inline-flex items-center gap-2" aria-live="polite">
          <span className={`size-2.5 rounded-full ${TONE_DOT[status.tone]}`} aria-hidden="true" />
          {status.label}
        </span>
      </div>
      <div className="mt-2 flex gap-1" aria-hidden="true">
        {Array.from({ length: status.neededTotal }, (_, i) => (
          <span
            key={i}
            className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${
              i < status.neededDone ? (status.tone === 'error' ? 'bg-error' : 'bg-navy') : 'bg-line'
            }`}
          />
        ))}
      </div>

      <p className="mt-5 flex items-baseline justify-between border-t border-line pt-4">
        <span className="text-muted">
          Total{itemCount > 0 && ` · ${itemCount} ${itemCount === 1 ? 'item' : 'items'}`}
        </span>
        <span className="text-2xl font-semibold" aria-live="polite">
          {format(check.totalKobo)}
        </span>
      </p>

      {check.missing.length > 0 && <p className="mt-3 text-sm text-muted">Still needed: {check.missing.join(', ')}.</p>}

      <Button onClick={addToBag} disabled={!check.canAdd || updating} className="mt-5 w-full">
        Add setup to bag
      </Button>
      <p className="mt-3 text-xs text-muted">Prices are checked again at checkout. Delivery is worked out there too.</p>
    </div>
  );
}
