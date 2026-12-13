import Button from '@/components/ui/Button';
import { useMoney } from '@/hooks/useMoney';
import { useCart } from '@/store/cart';
import type { BuildCheck } from '@/types/builder';
import { TONE_DOT, loadoutStatus } from './loadoutStatus';

// On phones the loadout bar sits at the bottom of the screen, so the total and button are always in reach
export default function MobileLoadoutBar({ check, updating }: { check: BuildCheck; updating: boolean }) {
  const { format } = useMoney();
  const addMany = useCart((s) => s.addMany);
  const status = loadoutStatus(check);

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t border-line bg-ice/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{format(check.totalKobo)}</p>
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <span className={`size-2 rounded-full ${TONE_DOT[status.tone]}`} aria-hidden="true" />
          {status.label}
          {status.neededDone < status.neededTotal && ` · ${status.neededTotal - status.neededDone} to go`}
        </p>
      </div>
      <Button
        onClick={() =>
          addMany(check.picks.map((p) => ({ variantId: p.variantId, quantity: p.quantity, priceKobo: p.priceKobo })))
        }
        disabled={!check.canAdd || updating}
        className="shrink-0 px-5"
      >
        Add to bag
      </Button>
    </div>
  );
}
