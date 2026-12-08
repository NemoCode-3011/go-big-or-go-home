import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiDelete, apiGet, apiPost, apiPut } from '@/lib/api';
import type { AdminCollection, AdminCollectionDetail } from '@/types/admin';

export function useCollections() {
  return useQuery({
    queryKey: ['admin', 'collections', 'list'],
    queryFn: async () => (await apiGet<{ data: AdminCollection[] }>('/admin/collections')).data,
  });
}

export function useCollection(id: number) {
  return useQuery({
    queryKey: ['admin', 'collections', 'detail', id],
    queryFn: async () => (await apiGet<{ data: AdminCollectionDetail }>(`/admin/collections/${id}`)).data,
    retry: false,
  });
}

export function useCreateCollection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { name: string }) => (await apiPost<{ data: AdminCollectionDetail }>('/admin/collections', body)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'collections', 'list'] }),
  });
}

// Every action returns the collection as it now is, which goes straight into the cache
export function useCollectionActions(id: number) {
  const qc = useQueryClient();
  const done = (saved: AdminCollectionDetail) => {
    qc.setQueryData(['admin', 'collections', 'detail', id], saved);
    qc.invalidateQueries({ queryKey: ['admin', 'collections', 'list'] });
    qc.invalidateQueries({ queryKey: ['admin', 'campaigns', 'meta'] }); // product counts on the campaign form
  };
  const url = `/admin/collections/${id}`;

  return {
    save: useMutation({
      mutationFn: async (body: { name: string; description: string; isActive: boolean }) => (await apiPut<{ data: AdminCollectionDetail }>(url, body)).data,
      onSuccess: done,
    }),
    add: useMutation({
      mutationFn: async (productId: number) => (await apiPost<{ data: AdminCollectionDetail }>(`${url}/products`, { productId })).data,
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: async (productId: number) => (await apiDelete<{ data: AdminCollectionDetail }>(`${url}/products/${productId}`)).data,
      onSuccess: done,
    }),
    reorder: useMutation({
      mutationFn: async (productIds: number[]) => (await apiPut<{ data: AdminCollectionDetail }>(`${url}/products/order`, { productIds })).data,
      onSuccess: done,
    }),
    destroy: useMutation({
      mutationFn: () => apiDelete(url),
      onSuccess: () => {
        qc.removeQueries({ queryKey: ['admin', 'collections', 'detail', id] });
        qc.invalidateQueries({ queryKey: ['admin', 'collections', 'list'] });
        qc.invalidateQueries({ queryKey: ['admin', 'campaigns', 'meta'] });
      },
    }),
  };
}