import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiDelete, apiGet, apiPost } from '@/lib/api';
import type { Subscriber, SubscriberFilter } from '@/types/admin';

type Counts = { subscribed: number; unsubscribed: number; newThisWeek: number };

export function useSubscribers(params: { filter: SubscriberFilter; q: string; page: number }) {
  const search = new URLSearchParams({ filter: params.filter, q: params.q, page: String(params.page) });
  return useQuery({
    queryKey: ['admin', 'newsletter', params],
    queryFn: () => apiGet<{ data: Subscriber[]; meta: { page: number; pageSize: number; total: number; counts: Counts } }>(`/admin/newsletter?${search}`),
    placeholderData: keepPreviousData,
  });
}

export function useSubscriberActions() {
  const qc = useQueryClient();
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'newsletter'] });
    qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
  };
  return {
    unsubscribe: useMutation({ mutationFn: (id: number) => apiPost(`/admin/newsletter/${id}/unsubscribe`, {}), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: number) => apiDelete(`/admin/newsletter/${id}`), onSuccess: refresh }),
  };
}