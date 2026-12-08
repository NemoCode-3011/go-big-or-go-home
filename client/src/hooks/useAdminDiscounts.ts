import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPatch, apiPost, apiPut } from '@/lib/api';
import type { Discount, DiscountDetail, DiscountPayload } from '@/types/admin';

export function useDiscounts(q: string) {
  return useQuery({
    queryKey: ['admin', 'discounts', 'list', q],
    queryFn: async () => (await apiGet<{ data: Discount[] }>(`/admin/discounts?q=${encodeURIComponent(q)}`)).data,
  });
}

export function useDiscount(id: number | null) {
  return useQuery({
    queryKey: ['admin', 'discounts', 'detail', id],
    queryFn: async () => (await apiGet<{ data: DiscountDetail }>(`/admin/discounts/${id}`)).data,
    enabled: id !== null,
    retry: false,
  });
}

// One hook for both: no id means "create"
export function useSaveDiscount(id: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: DiscountPayload) =>
      (id === null
        ? await apiPost<{ data: DiscountDetail }>('/admin/discounts', body)
        : await apiPut<{ data: DiscountDetail }>(`/admin/discounts/${id}`, body)
      ).data,
    onSuccess: (saved) => {
      qc.setQueryData(['admin', 'discounts', 'detail', saved.id], saved);
      qc.invalidateQueries({ queryKey: ['admin', 'discounts', 'list'] });
    },
  });
}

export function useToggleDiscount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) =>
      (await apiPatch<{ data: DiscountDetail }>(`/admin/discounts/${id}/active`, { isActive })).data,
    onSuccess: (saved) => {
      qc.setQueryData(['admin', 'discounts', 'detail', saved.id], saved);
      qc.invalidateQueries({ queryKey: ['admin', 'discounts', 'list'] });
    },
  });
}