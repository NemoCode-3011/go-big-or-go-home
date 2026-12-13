import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import SlotRow from '@/components/builder/SlotRow';
import SlotPicker from '@/components/builder/SlotPicker';
import BuildSummary from '@/components/builder/BuildSummary';
import MobileLoadoutBar from '@/components/builder/MobileLoadoutBar';
import SuggestBox from '@/components/builder/SuggestBox';
import ErrorState from '@/components/ui/ErrorState';
import { useBuildCheck } from '@/hooks/useBuildCheck';
import { useBuilder } from '@/store/builder';
import type { AiNotes, Base } from '@/types/builder';

const BASES: { value: Base; label: string; hint: string; image: string }[] = [
  { value: 'console', label: 'Console', hint: 'Games, pads and extras that all work together', image: '/hero/console.webp' },
  { value: 'pc', label: 'Gaming PC', hint: 'Pick every part, we check they fit', image: '/hero/case.webp' },
];

const TITLE_FONT = 'italic 900 1em "Barlow Condensed"';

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

  // The title font loads after the page, so wait for it before the words rise.
  // Otherwise they rise in a stand-in font and jump halfway through.
  const [fontReady, setFontReady] = useState(() => document.fonts.check(TITLE_FONT));
  useEffect(() => {
    if (fontReady) return;
    let alive = true;
    document.fonts.load(TITLE_FONT).then(() => alive && setFontReady(true));
    const fallback = setTimeout(() => alive && setFontReady(true), 1000); // never hide the title for long
    return () => {
      alive = false;
      clearTimeout(fallback);
    };
  }, [fontReady]);

  return (
    <>
      <title>Build your setup · GO BIG OR GO HOME</title>

      {/* The dark hero: title, what you're building, and the AI box */}
      <section className="bg-navy text-ice">
        <div className="container-page py-10 lg:py-14">
          {/* Each word rises from behind its own line, one after another */}
          <h1 className="flex flex-wrap gap-x-[0.25em] font-display text-hero font-black uppercase italic">
            {['Build', 'your', 'setup'].map((word, i) => (
              <span key={word} className="inline-block overflow-hidden px-[0.06em] pb-[0.05em]">
                <span
                  className={`inline-block motion-reduce:translate-y-0 motion-reduce:animate-none ${
                    fontReady ? 'animate-word-rise' : 'translate-y-[105%]'
                  } ${i === 2 ? 'text-sky' : ''}`}
                  style={{ animationDelay: `${i * 90}ms` }}
                >
                  {word}
                </span>
              </span>
            ))}
          </h1>
          <p className="mt-4 max-w-prose text-ice/75">
            Pick your parts and we’ll tell you straight away if something won’t work together.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2" role="radiogroup" aria-label="What are you building?">
            {BASES.map(({ value, label, hint, image }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={base === value}
                onClick={() => setBase(value)}
                className={`group flex items-center justify-between gap-4 overflow-hidden rounded-card p-5 text-left transition ${
                  base === value ? 'bg-white/10 ring-2 ring-sky' : 'bg-white/5 hover:bg-white/10'
                }`}
              >
                <span>
                  <span className="block font-display text-3xl font-black uppercase italic">{label}</span>
                  <span className="mt-1 block text-sm text-ice/70">{hint}</span>
                </span>
                <img
                  src={image}
                  alt=""
                  className="h-28 w-24 shrink-0 object-contain transition duration-300 group-hover:-translate-y-1 sm:h-32"
                />
              </button>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={complete}
                onChange={(e) => setComplete(e.target.checked)}
                className="size-5 accent-sky"
              />
              <span>
                <span className="font-semibold">Complete setup</span>
                <span className="text-sm text-ice/70"> · add a monitor, chair and the rest of the desk</span>
              </span>
            </label>
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-2 text-sm font-semibold text-ice/70 hover:text-ice"
            >
              <RotateCcw size={16} aria-hidden="true" />
              Start again
            </button>
          </div>

          <div className="mt-6">
            <SuggestBox key={base} totalKobo={check?.totalKobo ?? null} onNotes={setAiNotes} />
          </div>
        </div>
      </section>

      {/* The loadout: one card per slot, with the loadout bar beside it (below it on phones) */}
      <section className="container-page pt-10 pb-28 lg:py-16">
        {isError && !check ? (
          <ErrorState onRetry={() => refetch()} />
        ) : isPending || !check ? (
          <ul className="grid gap-4 sm:grid-cols-2" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className="h-44 animate-pulse rounded-card bg-white shadow-card" />
            ))}
          </ul>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
            <ul className={`grid gap-4 transition-opacity sm:grid-cols-2 ${isFetching ? 'opacity-80' : ''}`}>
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
      </section>

      {check && <MobileLoadoutBar check={check} updating={isFetching} />}

      <SlotPicker
        slot={slotToShow}
        pickedIds={check?.picks.filter((p) => p.slot === openSlot).map((p) => p.variantId) ?? []}
        onClose={() => setOpenSlot(null)}
      />
    </>
  );
}
