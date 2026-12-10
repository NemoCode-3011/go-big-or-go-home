import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPost } from '@/lib/api';
import type { ReturnDetail, ReturnRow, ReturnTab } from '@/types/admin';

export function useReturns(tab: ReturnTab) {
  return useQuery({
    queryKey: ['admin', 'returns', 'list', tab],
    queryFn: async () => (await apiGet<{ data: ReturnRow[] }>(`/admin/returns?status=${tab}`)).data,
  });
}

export function useReturn(id: number) {
  return useQuery({
    queryKey: ['admin', 'returns', 'detail', id],
    queryFn: async () => (await apiGet<{ data: ReturnDetail }>(`/admin/returns/${id}`)).data,
    retry: false,
  });
}

export function useReturnActions(id: number) {
  const qc = useQueryClient();
  const done = (saved: ReturnDetail) => {
    qc.setQueryData(['admin', 'returns', 'detail', id], saved);
    qc.invalidateQueries({ queryKey: ['admin', 'returns', 'list'] });
    qc.invalidateQueries({ queryKey: ['admin', 'badges'] });
    qc.invalidateQueries({ queryKey: ['admin', 'payments'] });
    qc.invalidateQueries({ queryKey: ['admin', 'inventory'] });
  };
  const post = (path: string) => async (body: object) => (await apiPost<{ data: ReturnDetail }>(`/admin/returns/${id}/${path}`, body)).data;

  return {
    approve: useMutation({ mutationFn: post('approve'), onSuccess: done }),
    reject: useMutation({ mutationFn: post('reject'), onSuccess: done }),
    receive: useMutation({ mutationFn: post('receive'), onSuccess: done }),
    decline: useMutation({ mutationFn: post('decline'), onSuccess: done }),
    refund: useMutation({ mutationFn: post('refund'), onSuccess: done }),
  };
}