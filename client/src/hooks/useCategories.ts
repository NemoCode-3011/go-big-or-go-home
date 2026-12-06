import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';
import type { Category } from '@/types/catalogue';

// Categories barely change, so keep them for 10 minutes before checking again.
export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await apiGet<{ data: Category[] }>('/categories')).data,
    staleTime: 10 * 60_000,
  });
}