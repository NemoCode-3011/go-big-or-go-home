import { Minus, Plus, X } from 'lucide-react';
import ProductImage from '@/components/catalogue/ProductImage';
import { useMoney } from '@/hooks/useMoney';
import { useBuilder } from '@/store/builder';
import type { AiNotes, BuildCheck, BuildIssue, BuildSlot } from '@/types/builder';
import { SLOT_ICONS } from './slotIcons';

type SlotRowProps = {
  slot: BuildSlot;
  picks: BuildCheck['picks'];
  issues: BuildIssue[];
  aiNotes: AiNotes;
  onOpen: () => void;
};

// Only controllers make sense in multiples of the same one (a second player)
const COUNTABLE = new Set(['controller']);

// One slot in the loadout: an empty dashed bay to fill, or the parts that fill it
export default function SlotRow({ slot, picks, issues, aiNotes, onOpen }: SlotRowProps) {
  const { format } = useMoney();
  const remove = useBuilder((s) => s.remove);
  const setQuantity = useBuilder((s) => s.setQuantity);
  const Icon = SLOT_ICONS[slot.key];

  const canAddMore = slot.max > 1 && picks.length > 0 && picks.length < slot.max;
  const hasError = issues.some((i) => i.severity === 'error');
  const isGame = slot.key === 'game';

  const header = (
    <div className="flex items-center justify-between gap-2">
      <h2 className="font-display text-xl font-black uppercase italic">{slot.label}</h2>
      <span
        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
          slot.required ? 'bg-navy text-ice' : 'border border-line text-muted'
        }`}
      >
        {slot.required ? 'Needed' : 'Optional'}
      </span>
    </div>
  );

  // Nothing picked yet: the whole card is the button
  if (picks.length === 0) {
    return (
      <li>
        <button
          type="button"
          onClick={onOpen}
          className="group flex h-full min-h-44 w-full flex-col rounded-card border-2 border-dashed border-line bg-white/60 p-4 text-left transition hover:border-navy hover:bg-white"
        >
          {header}
          <span className="flex flex-1 flex-col items-center justify-center gap-2 py-4 text-muted transition group-hover:text-navy">
            {Icon && <Icon size={40} strokeWidth={1.25} aria-hidden="true" />}
            <span className="text-sm font-semibold">Choose {slot.label.toLowerCase()}</span>
          </span>
        </button>
      </li>
    );
  }

  return (
    <li
      className={`flex h-full flex-col rounded-card bg-white p-4 shadow-card ${hasError ? 'ring-2 ring-error/60' : ''}`}
    >
      {header}

      <ul className="mt-3 space-y-2">
        {picks.map((p) => (
          <li
            key={p.variantId}
            // Picks pop in; AI picks one after another rather than all at once
            style={aiNotes[p.variantId] ? { animationDelay: `${aiNotes[p.variantId].order * 180}ms` } : undefined}
            className="flex animate-rise-in items-center gap-3 motion-reduce:animate-none"
          >
            <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-surface">
              <ProductImage
                src={p.imageUrl}
                alt=""
                fit={isGame ? 'cover' : 'contain'}
                className={`size-full ${isGame ? '' : 'p-2'}`}
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm leading-snug font-semibold">{p.name}</p>
              <p className="mt-0.5 text-sm text-muted">{format(p.priceKobo * p.quantity)}</p>
              {aiNotes[p.variantId]?.reason && (
                <p className="mt-0.5 text-xs text-muted italic">{aiNotes[p.variantId].reason}</p>
              )}
              {COUNTABLE.has(slot.key) && (
                <div className="mt-1.5 flex items-center gap-1" aria-label={`How many ${p.name}`}>
                  <button
                    type="button"
                    onClick={() => setQuantity(slot.key, p.variantId, p.quantity - 1)}
                    disabled={p.quantity <= 1}
                    aria-label="One fewer"
                    className="grid size-7 place-items-center rounded-full border border-line disabled:opacity-40"
                  >
                    <Minus size={14} />
                  </button>
                  <span className="w-6 text-center text-sm font-semibold">{p.quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity(slot.key, p.variantId, p.quantity + 1)}
                    disabled={p.quantity >= slot.max}
                    aria-label="One more"
                    className="grid size-7 place-items-center rounded-full border border-line disabled:opacity-40"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => remove(slot.key, p.variantId)}
              aria-label={`Remove ${p.name}`}
              className="grid size-9 shrink-0 place-items-center self-start rounded-full hover:bg-navy/5"
            >
              <X size={18} />
            </button>
          </li>
        ))}
      </ul>

      {issues.map((issue) => (
        <p key={issue.message} className={`mt-3 text-sm ${issue.severity === 'error' ? 'text-error' : 'text-warning'}`}>
          {issue.message}
        </p>
      ))}

      <div className="mt-auto flex gap-4 pt-3 text-sm font-semibold">
        {slot.max === 1 && (
          <button type="button" onClick={onOpen} className="underline underline-offset-4">
            Change
          </button>
        )}
        {canAddMore && (
          <button type="button" onClick={onOpen} className="underline underline-offset-4">
            Add another
          </button>
        )}
      </div>
    </li>
  );
}
