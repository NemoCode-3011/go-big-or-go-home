import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';

// The counts in the admin sidebar. The server sends 0 for anything this role can't act on.
export type AdminBadges = { toShip: number; problems: number; returns: number; reviews: number; paymentIssues: number };

export function useAdminBadges() {
  return useQuery({
    queryKey: ['admin', 'badges'],
    queryFn: async () => (await apiGet<{ data: AdminBadges }>('/admin/badges')).data,
    refetchInterval: 60_000,
  });
}
