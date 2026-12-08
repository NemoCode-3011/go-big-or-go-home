import { useState } from 'react';

// A discount code you can tap to copy. If the browser blocks copying (e.g. not on https),
// the code is still there to read and select.
export default function CodeChip({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable: nothing to do, the code is visible
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy discount code ${code}`}
      className="inline-flex items-center gap-2 rounded-lg border border-dashed border-current px-2.5 py-0.5 font-mono font-semibold select-all"
    >
      {code}
      <span aria-live="polite" className="font-sans text-xs font-semibold opacity-70">{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
}