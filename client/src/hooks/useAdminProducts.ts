import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPost, apiPut, apiDelete, apiPatch } from '@/lib/api';
import type { AdminProduct, AdminProductRow, ProductFormMeta, ProductPayload, ProductStatus } from '@/types/admin';

type ListParams = { q: string; status: ProductStatus | ''; category: string; page: number };

export function useAdminProducts(params: ListParams) {
  const search = new URLSearchParams({ q: params.q, page: String(params.page) });
  if (params.status) search.set('status', params.status);
  if (params.category) search.set('category', params.category);
  return useQuery({
    queryKey: ['admin', 'products', 'list', params],
    queryFn: () => apiGet<{ data: AdminProductRow[]; meta: { page: number; pageSize: number; total: number } }>(`/admin/products?${search}`),
    placeholderData: keepPreviousData,
  });
}

// Categories, brands and so on barely change, so these are kept for a while
export function useProductFormMeta() {
  return useQuery({
    queryKey: ['admin', 'products', 'meta'],
    queryFn: async () => (await apiGet<{ data: ProductFormMeta }>('/admin/products/meta')).data,
    staleTime: 5 * 60_000,
  });
}

export function useAdminProduct(id: number) {
  return useQuery({
    queryKey: ['admin', 'products', 'detail', id],
    queryFn: async () => (await apiGet<{ data: AdminProduct }>(`/admin/products/${id}`)).data,
    retry: false,
  });
}

export function useCreateProduct() {
  return useMutation({
    mutationFn: async (body: { name: string; categoryId: number }) =>
      (await apiPost<{ data: { id: number } }>('/admin/products', body)).data.id,
  });
}

export function useSaveProduct(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: ProductPayload) => (await apiPut<{ data: AdminProduct }>(`/admin/products/${id}`, body)).data,
    onSuccess: (saved) => {
      qc.setQueryData(['admin', 'products', 'detail', id], saved); // the form reloads from what the server saved
      qc.invalidateQueries({ queryKey: ['admin', 'products', 'list'] });
    },
  });
}
export function useDeleteProduct(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiDelete(`/admin/products/${id}`),
    onSuccess: () => {
      qc.removeQueries({ queryKey: ['admin', 'products', 'detail', id] });
      qc.invalidateQueries({ queryKey: ['admin', 'products', 'list'] });
    },
  });
}
export function useSetProductStatus(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (status: ProductStatus) =>
      (await apiPatch<{ data: AdminProduct }>(`/admin/products/${id}/status`, { status })).data,
    onSuccess: (saved) => {
      qc.setQueryData(['admin', 'products', 'detail', id], saved);
      qc.invalidateQueries({ queryKey: ['admin', 'products', 'list'] });
    },
  });
}