import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import Button from '@/components/ui/Button';
import { useSuggestSetup } from '@/hooks/useSuggestSetup';
import { useMoney } from '@/hooks/useMoney';
import { useBuilder } from '@/store/builder';
import type { AiNotes, Base, BuildPick, BuildSuggestion } from '@/types/builder';

type SuggestBoxProps = {
  totalKobo: number | null; // the real total from the server, never the AI's guess
  onNotes: (notes: AiNotes) => void;
};

const MAX = 300;

// One tap ideas, for people who don't know what to type.
// The budgets are written in the shopper's currency, so a dollar shopper doesn't see naira.
const BUDGETS: Record<string, { console: string; pc: string }> = {
  NGN: { console: '₦1.2m', pc: '₦2.5m' },
  USD: { console: '$800', pc: '$1,700' },
  GBP: { console: '£600', pc: '£1,250' },
};

function ideasFor(base: Base, code: string) {
  const budget = BUDGETS[code] ?? BUDGETS.NGN;
  return base === 'console'
    ? [
        `Couch co-op PS5 for two, under ${budget.console}`,
        'Budget Switch for party games',
        'PS5 for FC and racing, with a good headset',
      ]
    : [
        `1440p gaming PC around ${budget.pc}`,
        'Cheapest PC that runs Valorant well',
        'Streaming and gaming PC, no budget limit',
      ];
}

// Just something to read while Gemini thinks
const THINKING = ['Reading the catalogue…', 'Checking what fits together…', 'Balancing the budget…', 'Naming your setup…'];

export default function SuggestBox({ totalKobo, onNotes }: SuggestBoxProps) {
  const { format, currency } = useMoney();
  const base = useBuilder((s) => s.base);
  const complete = useBuilder((s) => s.complete);
  const picks = useBuilder((s) => s.picks[s.base]);
  const load = useBuilder((s) => s.load);
  const suggest = useSuggestSetup();

  const [request, setRequest] = useState('');
  const [result, setResult] = useState<BuildSuggestion | null>(null);
  const [previous, setPrevious] = useState<BuildPick[] | null>(null); // for "Put my picks back"
  const [step, setStep] = useState(0);

  // Move through the thinking lines while we wait
  useEffect(() => {
    if (!suggest.isPending) return;
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, THINKING.length - 1)), 1500);
    return () => clearInterval(timer);
  }, [suggest.isPending]);

  const ask = (text: string) => {
    const before = picks;
    setStep(0);
    suggest.mutate(
      { base, complete, request: text },
      {
        onSuccess: (answer) => {
          setPrevious(before.length > 0 ? before : null);
          load(answer.picks.map(({ slot, variantId, quantity }) => ({ slot, variantId, quantity })));
          onNotes(Object.fromEntries(answer.picks.map((p, i) => [p.variantId, { reason: p.reason, order: i }])));
          setResult(answer);
        },
      },
    );
  };

  const tryIdea = (idea: string) => {
    setRequest(idea);
    ask(idea);
  };

  const undo = () => {
    if (previous) load(previous);
    setPrevious(null);
    setResult(null);
    onNotes({});
  };

  // How the real total sits against the budget Gemini read
  const budget = result?.budgetKobo ?? null;
  const over = budget !== null && totalKobo !== null && totalKobo > budget;
  const filled = budget && totalKobo !== null ? Math.min(totalKobo / budget, 1) * 100 : 0;

  return (
    <div className="relative isolate overflow-hidden rounded-card border border-ice/15 bg-white/5 p-5 text-ice">
      {/* Soft colour drifting behind the content, the same blobs as the sign-in page.
          They speed up while Gemini is thinking. */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 motion-reduce:hidden">
        <div
          className={`absolute -top-24 -left-16 size-72 animate-blob rounded-full bg-sky/30 blur-3xl ${
            suggest.isPending ? '[animation-duration:3s]' : ''
          }`}
        />
        <div
          className={`absolute -right-20 -bottom-24 size-80 animate-blob rounded-full bg-lavender/30 blur-3xl [animation-delay:-5s] [animation-direction:reverse] ${
            suggest.isPending ? '[animation-duration:4s]' : ''
          }`}
        />
      </div>
      <p className="flex items-center gap-2 font-semibold">
        <Sparkles size={18} aria-hidden="true" />
        Not sure where to start? Tell us what you want and we’ll suggest a setup
      </p>

      <ul className="mt-3 flex flex-wrap gap-2">
        {ideasFor(base, currency.code).map((idea) => (
          <li key={idea}>
            <button
              type="button"
              onClick={() => tryIdea(idea)}
              disabled={suggest.isPending}
              className="rounded-full border border-ice/30 px-3 py-1.5 text-sm transition hover:border-sky hover:text-sky disabled:opacity-50"
            >
              {idea}
            </button>
          </li>
        ))}
      </ul>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(request);
        }}
      >
        <label htmlFor="suggest" className="sr-only">
          Describe your setup
        </label>
        <textarea
          id="suggest"
          value={request}
          onChange={(e) => setRequest(e.target.value.slice(0, MAX))}
          rows={2}
          placeholder="Or describe it yourself: who's playing, what games, your budget"
          className="mt-3 w-full resize-none rounded-xl bg-white p-3 text-navy outline-none focus:ring-2 focus:ring-sky"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-ice/70">
            Suggested by Google Gemini. Please don’t include personal details. {request.length}/{MAX}
          </p>
          <Button type="submit" loading={suggest.isPending} disabled={request.trim().length < 3}>
            Suggest a setup
          </Button>
        </div>
      </form>

      {suggest.isPending && (
        <p className="mt-3 text-sm text-sky" aria-live="polite">
          {THINKING[step]}
        </p>
      )}

      {suggest.isError && (
        <p role="alert" className="mt-3 text-sm text-sky">
          {suggest.error.message}
        </p>
      )}

      {result && !suggest.isPending && (
        <div className="mt-4 animate-rise-in rounded-xl bg-white/10 p-4 motion-reduce:animate-none" aria-live="polite">
          <p className="font-display text-3xl font-black uppercase italic">{result.title}</p>
          <p className="mt-1 text-sm">{result.summary}</p>

          {totalKobo !== null && (
            <div className="mt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className="font-semibold">{format(totalKobo)}</span>
                {budget !== null && (
                  <span className={over ? 'text-sky' : 'text-ice/70'}>
                    {over ? `${format(totalKobo - budget)} over your ${format(budget)} budget` : `of your ${format(budget)} budget`}
                  </span>
                )}
              </div>
              {budget !== null && (
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15" aria-hidden="true">
                  <div
                    className={`h-full rounded-full transition-[width] duration-700 ${over ? 'bg-error' : 'bg-sky'}`}
                    style={{ width: `${filled}%` }}
                  />
                </div>
              )}
            </div>
          )}

          <p className="mt-3 text-sm text-ice/70">Check it over and change anything you like below.</p>
          {previous && (
            <button type="button" onClick={undo} className="mt-2 text-sm font-semibold underline underline-offset-4">
              Put my picks back
            </button>
          )}
        </div>
      )}
    </div>
  );
}