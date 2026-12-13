import { useState } from 'react';
import { Check } from 'lucide-react';
import Drawer from '@/components/ui/Drawer';
import ProductImage from '@/components/catalogue/ProductImage';
import AvailabilityBadge from '@/components/catalogue/AvailabilityBadge';
import { useMoney } from '@/hooks/useMoney';
import { useBuilder } from '@/store/builder';
import type { BuildCandidate, BuildSlot } from '@/types/builder';

type SlotPickerProps = {
  slot: BuildSlot | null; // null = closed
  pickedIds: number[];
  onClose: () => void;
};

// Parts that fit come first, then the ones that clash, then the sold-out ones
const rank = (c: BuildCandidate) => (c.availability === 'out_of_stock' ? 2 : c.problem ? 1 : 0);

export default function SlotPicker({ slot, pickedIds, onClose }: SlotPickerProps) {
  const { format } = useMoney();
  const choose = useBuilder((s) => s.choose);
  const remove = useBuilder((s) => s.remove);
  const [search, setSearch] = useState('');

  const close = () => {
    setSearch('');
    onClose();
  };

  const candidates = (slot?.candidates ?? [])
    .filter((c) => c.name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => rank(a) - rank(b));
  const isFull = slot ? slot.max > 1 && pickedIds.length >= slot.max : false;

  const pick = (c: BuildCandidate) => {
    if (!slot) return;
    if (pickedIds.includes(c.variantId)) {
      remove(slot.key, c.variantId);
      return;
    }
    choose(slot.key, c.variantId, slot.max);
    if (slot.max === 1) close(); // one-part slots are done after one tap
  };

  return (
    <Drawer open={slot !== null} onClose={close} title={slot ? `Choose ${slot.label.toLowerCase()}` : ''}>
      {slot && (
        <div className="space-y-3 p-5">
          {slot.max > 1 && (
            <p className="text-sm text-muted">
              Pick up to {slot.max}. Tap a picked one again to take it out.
            </p>
          )}
          {slot.candidates.length > 8 && (
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${slot.label.toLowerCase()}`}
              aria-label={`Search ${slot.label.toLowerCase()}`}
              className="h-12 w-full rounded-full border border-line bg-white px-5 outline-none focus:border-navy"
            />
          )}

          {candidates.length === 0 && <p className="py-8 text-center text-muted">Nothing here matches.</p>}

          <ul className="space-y-2">
            {candidates.map((c) => {
              const picked = pickedIds.includes(c.variantId);
              // A picked part can always be taken out, even if something else now clashes with it
              const blocked = !picked && (c.availability === 'out_of_stock' || c.problem !== null || isFull);
              return (
                <li key={c.variantId}>
                  <button
                    type="button"
                    onClick={() => pick(c)}
                    disabled={blocked}
                    aria-pressed={picked}
                    className={`flex w-full items-center gap-3 rounded-card border bg-white p-3 text-left transition disabled:cursor-not-allowed ${
                      picked ? 'border-navy shadow-card' : 'border-transparent hover:border-line'
                    } ${blocked ? 'opacity-60' : ''}`}
                  >
                    <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-surface">
                      <ProductImage
                        src={c.imageUrl}
                        alt=""
                        fit={slot.key === 'game' ? 'cover' : 'contain'}
                        className={`size-full ${slot.key === 'game' ? '' : 'p-1.5'}`}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 leading-snug font-semibold">{c.name}</p>
                      <p className="mt-0.5 text-sm font-semibold">{format(c.priceKobo)}</p>
                      {c.problem && !picked ? (
                        <p className="mt-1 text-sm text-error">{c.problem}</p>
                      ) : (
                        <AvailabilityBadge availability={c.availability} />
                      )}
                    </div>
                    {picked && (
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-navy text-ice">
                        <Check size={18} aria-hidden="true" />
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Drawer>
  );
}
