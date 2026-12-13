import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiPost } from '@/lib/api';
import { useBuilder } from '@/store/builder';
import type { BuildCheck } from '@/types/builder';

// Sends the current setup to the server, which answers with what fits, what clashes and the total.
// The old answer stays on screen while the new one loads, so the page doesn't flash.
export function useBuildCheck() {
  const base = useBuilder((s) => s.base);
  const complete = useBuilder((s) => s.complete);
  const picks = useBuilder((s) => s.picks[s.base]);

  return useQuery({
    queryKey: ['build-check', base, complete, picks],
    queryFn: () => apiPost<{ data: BuildCheck }>('/builder/check', { base, complete, picks }),
    select: (res) => res.data,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}
