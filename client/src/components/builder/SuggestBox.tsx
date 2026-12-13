import { useState, type FormEvent } from 'react';
import { Sparkles } from 'lucide-react';
import Button from '@/components/ui/Button';
import { useSuggestSetup } from '@/hooks/useSuggestSetup';
import { useMoney } from '@/hooks/useMoney';
import { useBuilder } from '@/store/builder';
import type { BuildPick } from '@/types/builder';

type SuggestBoxProps = {
  totalKobo: number | null; // the real total from the server, shown beside the AI's summary
  onReasons: (reasons: Record<number, string>) => void;
};

const MAX = 300;

export default function SuggestBox({ totalKobo, onReasons }: SuggestBoxProps) {
  const { format } = useMoney();
  const base = useBuilder((s) => s.base);
  const complete = useBuilder((s) => s.complete);
  const picks = useBuilder((s) => s.picks[s.base]);
  const load = useBuilder((s) => s.load);
  const suggest = useSuggestSetup();

  const [request, setRequest] = useState('');
  const [summary, setSummary] = useState<string | null>(null);
  const [previous, setPrevious] = useState<BuildPick[] | null>(null); // for "Put mine back"

  const ask = (e: FormEvent) => {
    e.preventDefault();
    const before = picks;
    suggest.mutate(
      { base, complete, request },
      {
        onSuccess: (result) => {
          setPrevious(before.length > 0 ? before : null);
          load(result.picks.map(({ slot, variantId, quantity }) => ({ slot, variantId, quantity })));
          onReasons(Object.fromEntries(result.picks.map((p) => [p.variantId, p.reason])));
          setSummary(result.summary);
        },
      },
    );
  };

  const undo = () => {
    if (previous) load(previous);
    setPrevious(null);
    setSummary(null);
    onReasons({});
  };

  return (
    <form onSubmit={ask} className="rounded-card bg-navy p-5 text-ice">
      <label htmlFor="suggest" className="flex items-center gap-2 font-semibold">
        <Sparkles size={18} aria-hidden="true" />
        Not sure where to start? Describe it and we’ll suggest a setup
      </label>
      <textarea
        id="suggest"
        value={request}
        onChange={(e) => setRequest(e.target.value.slice(0, MAX))}
        rows={2}
        placeholder={
          base === 'pc'
            ? 'e.g. A 1440p gaming PC for Warzone, around ₦2.5m'
            : 'e.g. PS5 for two players who mostly play FC, under ₦1.2m'
        }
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

      {suggest.isError && (
        <p role="alert" className="mt-3 text-sm text-sky">
          {suggest.error.message}
        </p>
      )}

      {summary && !suggest.isPending && (
        <div className="mt-4 rounded-xl bg-white/10 p-4 text-sm" aria-live="polite">
          <p>{summary}</p>
          {totalKobo !== null && (
            <p className="mt-2 font-semibold">Total for these picks: {format(totalKobo)}</p>
          )}
          <p className="mt-2 text-ice/70">Check it over and change anything you like below.</p>
          {previous && (
            <button type="button" onClick={undo} className="mt-2 font-semibold underline underline-offset-4">
              Put my picks back
            </button>
          )}
        </div>
      )}
    </form>
  );
}
