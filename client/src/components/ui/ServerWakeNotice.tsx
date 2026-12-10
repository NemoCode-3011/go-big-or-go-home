import { useEffect, useState } from 'react';

// The free server sleeps when nobody's visited for a while. If the first request is slow,
// say so, so it looks like waiting rather than broken.
export default function ServerWakeNotice() {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    let answered = false;
    const timer = setTimeout(() => !answered && setSlow(true), 3000);
    fetch('/api/health')
      .catch(() => {})
      .finally(() => {
        answered = true;
        clearTimeout(timer);
        setSlow(false);
      });
    return () => clearTimeout(timer);
  }, []);

  if (!slow) return null;
  return (
    <div role="status" className="fixed bottom-4 left-1/2 z-[60] w-[min(92vw,26rem)] -translate-x-1/2 rounded-2xl bg-navy px-5 py-3 text-center text-sm text-ice shadow-lift">
      Waking up the server. On the free plan this can take up to a minute, thanks for waiting.
    </div>
  );
}