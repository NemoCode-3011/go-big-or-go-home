import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';
import type { Category } from '@/types/catalogue';

// Categories barely change, so keep them for 10 minutes before checking again.
// The key is ['categories', 'list'] so it can never clash with another query that caches
// the whole { data } response under ['categories'].
export function useCategories() {
  return useQuery({
    queryKey: ['categories', 'list'],
    queryFn: async () => {
      const body = await apiGet<{ data: Category[] }>('/categories');
      return Array.isArray(body.data) ? body.data : [];
    },
    staleTime: 10 * 60_000,
  });
}