import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPatch, apiPost } from '@/lib/api';
import type { AdjustReason, InventoryRow, StockFilter, StockMovement } from '@/types/admin';

export function useInventory(params: { filter: StockFilter; q: string; page: number }) {
  const search = new URLSearchParams({ filter: params.filter, q: params.q, page: String(params.page) });
  return useQuery({
    queryKey: ['admin', 'inventory', 'list', params],
    queryFn: () =>
      apiGet<{ data: InventoryRow[]; meta: { page: number; pageSize: number; total: number; counts: { low: number; out: number } } }>(
        `/admin/inventory?${search}`,
      ),
    placeholderData: keepPreviousData,
  });
}

export function useStockHistory(variantId: number, enabled: boolean) {
  return useQuery({
    queryKey: ['admin', 'inventory', 'history', variantId],
    queryFn: async () => (await apiGet<{ data: StockMovement[] }>(`/admin/inventory/${variantId}/history`)).data,
    enabled,
  });
}

// After any stock change: the list, this variant's history, the overview and product pages all refresh
export function useStockActions(variantId: number) {
  const qc = useQueryClient();
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'inventory'] });
    qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
    qc.invalidateQueries({ queryKey: ['admin', 'products'] });
  };
  return {
    adjust: useMutation({
      mutationFn: (body: { reason: AdjustReason; quantity: number; note: string }) => apiPost(`/admin/inventory/${variantId}/adjust`, body),
      onSuccess: refresh,
    }),
    threshold: useMutation({
      mutationFn: (threshold: number) => apiPatch(`/admin/inventory/${variantId}/threshold`, { threshold }),
      onSuccess: refresh,
    }),
  };
}