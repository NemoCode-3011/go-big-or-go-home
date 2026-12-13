import { Minus, Plus, X } from 'lucide-react';
import ProductImage from '@/components/catalogue/ProductImage';
import { useMoney } from '@/hooks/useMoney';
import { useBuilder } from '@/store/builder';
import type { AiNotes, BuildCheck, BuildIssue, BuildSlot } from '@/types/builder';

type SlotRowProps = {
  slot: BuildSlot;
  picks: BuildCheck['picks'];
  issues: BuildIssue[];
  aiNotes: AiNotes;
  onOpen: () => void;
};

// Only controllers make sense in multiples of the same one (a second player)
const COUNTABLE = new Set(['controller']);

export default function SlotRow({ slot, picks, issues, aiNotes, onOpen }: SlotRowProps) {
  const { format } = useMoney();
  const remove = useBuilder((s) => s.remove);
  const setQuantity = useBuilder((s) => s.setQuantity);

  const empty = picks.length === 0;
  const canAddMore = slot.max > 1 && picks.length > 0 && picks.length < slot.max;
  const hasError = issues.some((i) => i.severity === 'error');

  return (
    <li className={`rounded-card bg-white p-4 shadow-card ${hasError ? 'ring-2 ring-error/60' : ''}`}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">{slot.label}</h2>
          <p className="text-xs text-muted">{slot.required ? 'Needed' : 'Optional'}</p>
        </div>
        {(empty || slot.max === 1) && (
          <button
            type="button"
            onClick={onOpen}
            className={`h-10 rounded-full px-5 text-sm font-semibold ${empty ? 'bg-sky' : 'border border-navy hover:bg-navy hover:text-ice'}`}
          >
            {empty ? 'Choose' : 'Change'}
          </button>
        )}
      </div>

      {picks.length > 0 && (
        <ul className="mt-3 space-y-2">
          {picks.map((p) => (
            <li
              key={p.variantId}
              // AI picks rise in one after another, rather than all at once
              style={aiNotes[p.variantId] ? { animationDelay: `${aiNotes[p.variantId].order * 180}ms` } : undefined}
              className={`flex items-center gap-3 rounded-xl bg-surface p-2 ${
                aiNotes[p.variantId] ? 'animate-rise-in motion-reduce:animate-none' : ''
              }`}
            >
              <div className="size-12 shrink-0 overflow-hidden rounded-lg bg-white">
                <ProductImage
                  src={p.imageUrl}
                  alt=""
                  fit={slot.key === 'game' ? 'cover' : 'contain'}
                  className={`size-full ${slot.key === 'game' ? '' : 'p-1'}`}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{p.name}</p>
                <p className="text-sm text-muted">{format(p.priceKobo * p.quantity)}</p>
                {aiNotes[p.variantId]?.reason && (
                  <p className="mt-0.5 text-xs text-muted italic">{aiNotes[p.variantId].reason}</p>
                )}
              </div>

              {COUNTABLE.has(slot.key) && (
                <div className="flex items-center gap-1" aria-label={`How many ${p.name}`}>
                  <button
                    type="button"
                    onClick={() => setQuantity(slot.key, p.variantId, p.quantity - 1)}
                    disabled={p.quantity <= 1}
                    aria-label="One fewer"
                    className="grid size-8 place-items-center rounded-full border border-line disabled:opacity-40"
                  >
                    <Minus size={14} />
                  </button>
                  <span className="w-6 text-center text-sm font-semibold">{p.quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity(slot.key, p.variantId, p.quantity + 1)}
                    disabled={p.quantity >= slot.max}
                    aria-label="One more"
                    className="grid size-8 place-items-center rounded-full border border-line disabled:opacity-40"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => remove(slot.key, p.variantId)}
                aria-label={`Remove ${p.name}`}
                className="grid size-9 place-items-center rounded-full hover:bg-navy/5"
              >
                <X size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {canAddMore && (
        <button type="button" onClick={onOpen} className="mt-3 text-sm font-semibold underline underline-offset-4">
          Add another
        </button>
      )}

      {issues.map((issue) => (
        <p key={issue.message} className={`mt-3 text-sm ${issue.severity === 'error' ? 'text-error' : 'text-warning'}`}>
          {issue.message}
        </p>
      ))}
    </li>
  );
}
