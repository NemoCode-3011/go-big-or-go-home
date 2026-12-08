import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPost } from '@/lib/api';
import type { AdminOrderDetail, AdminOrderList, OrderHistoryEntry, OrderTab } from '@/types/admin';

export function useAdminOrders(params: { tab: OrderTab; q: string; page: number }) {
  const search = new URLSearchParams({ tab: params.tab, q: params.q, page: String(params.page) });
  return useQuery({
    queryKey: ['admin', 'orders', 'list', params],
    queryFn: () => apiGet<AdminOrderList>(`/admin/orders?${search}`),
    placeholderData: keepPreviousData, // keep showing the old page while the next one loads
  });
}

export function useAdminOrder(reference: string) {
  return useQuery({
    queryKey: ['admin', 'orders', 'detail', reference],
    queryFn: async () =>
      (await apiGet<{ data: { order: AdminOrderDetail; history: OrderHistoryEntry[] } }>(`/admin/orders/${reference}`)).data,
    retry: false,
  });
}

type StepInput =
  | { step: 'ship'; body: { courier: string; trackingReference: string } }
  | { step: 'deliver'; body?: undefined }
  | { step: 'cancel'; body: { reason?: string } };

// Ship, deliver or cancel. Afterwards the order, the lists and the overview all refresh.
export function useOrderStep(reference: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ step, body }: StepInput) => apiPost(`/admin/orders/${reference}/${step}`, body ?? {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'orders'] });
      qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
  });
}