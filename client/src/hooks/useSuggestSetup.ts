import { useMutation } from '@tanstack/react-query';
import { apiPost } from '@/lib/api';
import type { Base, BuildSuggestion } from '@/types/builder';

// Asks the server for an AI-picked setup. The server has already checked the picks are real.
export function useSuggestSetup() {
  return useMutation({
    mutationFn: async (body: { base: Base; complete: boolean; request: string }) =>
      (await apiPost<{ data: BuildSuggestion }>('/builder/suggest', body)).data,
  });
}
