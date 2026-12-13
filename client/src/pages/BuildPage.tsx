import { useState } from 'react';
import { Gamepad2, Monitor, RotateCcw } from 'lucide-react';
import SlotRow from '@/components/builder/SlotRow';
import SlotPicker from '@/components/builder/SlotPicker';
import BuildSummary from '@/components/builder/BuildSummary';
import SuggestBox from '@/components/builder/SuggestBox';
import ErrorState from '@/components/ui/ErrorState';
import { useBuildCheck } from '@/hooks/useBuildCheck';
import { useBuilder } from '@/store/builder';
import type { AiNotes, Base } from '@/types/builder';

const BASES: { value: Base; label: string; hint: string; icon: typeof Gamepad2 }[] = [
  { value: 'console', label: 'Console', hint: 'A console with games, pads and extras', icon: Gamepad2 },
  { value: 'pc', label: 'Gaming PC', hint: 'Pick each part, we check they fit', icon: Monitor },
];

export default function BuildPage() {
  const base = useBuilder((s) => s.base);
  const complete = useBuilder((s) => s.complete);
  const setBase = useBuilder((s) => s.setBase);
  const setComplete = useBuilder((s) => s.setComplete);
  const reset = useBuilder((s) => s.reset);
  const { data: check, isPending, isError, isFetching, refetch } = useBuildCheck();
  const [openSlot, setOpenSlot] = useState<string | null>(null);
  const [aiNotes, setAiNotes] = useState<AiNotes>({});

  const slotToShow = check?.slots.find((s) => s.key === openSlot) ?? null;

  return (
    <section className="container-page section-space">
      <title>Build your setup · GO BIG OR GO HOME</title>

      {/* Each word rises from behind its own line, one after another */}
      <h1 className="flex flex-wrap gap-x-[0.25em] font-display text-section font-black uppercase italic">
        {['Build', 'your', 'setup'].map((word, i) => (
          <span key={word} className="inline-block overflow-hidden px-[0.06em] pb-[0.05em]">
            <span
              className="inline-block animate-word-rise motion-reduce:animate-none"
              style={{ animationDelay: `${i * 120}ms` }}
            >
              {word}
            </span>
          </span>
        ))}
      </h1>
      <p className="mt-3 max-w-prose text-muted">
        Pick your parts and we’ll tell you straight away if something won’t work together.
      </p>

      <div className="mt-8 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="What are you building?">
        {BASES.map(({ value, label, hint, icon: Icon }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={base === value}
            onClick={() => setBase(value)}
            className={`flex items-center gap-4 rounded-card border-2 bg-white p-4 text-left transition ${
              base === value ? 'border-navy shadow-card' : 'border-transparent hover:border-line'
            }`}
          >
            <Icon size={32} strokeWidth={1.5} aria-hidden="true" />
            <span>
              <span className="block font-semibold">{label}</span>
              <span className="block text-sm text-muted">{hint}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <label className="flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={complete}
            onChange={(e) => setComplete(e.target.checked)}
            className="size-5 accent-navy"
          />
          <span>
            <span className="font-semibold">Complete setup</span>
            <span className="text-sm text-muted"> · add a monitor, chair and the rest of the desk</span>
          </span>
        </label>
        <button type="button" onClick={reset} className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-navy">
          <RotateCcw size={16} aria-hidden="true" />
          Start again
        </button>
      </div>

      <div className="mt-6">
        <SuggestBox key={base} totalKobo={check?.totalKobo ?? null} onNotes={setAiNotes} />
      </div>

      {isError && !check ? (
        <div className="mt-8">
          <ErrorState onRetry={() => refetch()} />
        </div>
      ) : isPending || !check ? (
        <ul className="mt-8 space-y-3" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="h-20 animate-pulse rounded-card bg-white shadow-card" />
          ))}
        </ul>
      ) : (
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_360px]">
          <ul className={`space-y-3 transition-opacity ${isFetching ? 'opacity-80' : ''}`}>
            {check.slots.map((slot) => (
              <SlotRow
                key={slot.key}
                slot={slot}
                picks={check.picks.filter((p) => p.slot === slot.key)}
                // Each problem shows on the part that causes it (the first slot it names)
                issues={check.issues.filter((i) => i.slots[0] === slot.key)}
                aiNotes={aiNotes}
                onOpen={() => setOpenSlot(slot.key)}
              />
            ))}
          </ul>
          <div className="lg:sticky lg:top-24">
            <BuildSummary check={check} updating={isFetching} />
          </div>
        </div>
      )}

      <SlotPicker
        slot={slotToShow}
        pickedIds={check?.picks.filter((p) => p.slot === openSlot).map((p) => p.variantId) ?? []}
        onClose={() => setOpenSlot(null)}
      />
    </section>
  );
}