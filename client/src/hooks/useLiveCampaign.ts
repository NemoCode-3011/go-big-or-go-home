import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';
import type { LiveCampaign } from '@/types/catalogue';

// The announcement bar is on every page; one shared, cached request serves them all
export function useLiveCampaign() {
  return useQuery({
    queryKey: ['campaign', 'live'],
    queryFn: async () => (await apiGet<{ data: LiveCampaign | null }>('/campaigns/live')).data,
    staleTime: 60_000,
  });
}