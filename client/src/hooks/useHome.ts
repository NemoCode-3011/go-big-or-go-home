import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';
import type { HomeData } from '@/types/catalogue';

// Everything the homepage shows, in one request. The server caches it for a minute,
// so i treat it as fresh for a minute too and don't refetch on every visit.
export function useHome() {
  return useQuery({
    queryKey: ['home'],
    queryFn: async () => (await apiGet<{ data: HomeData }>('/home')).data,
    staleTime: 60_000,
  });
}