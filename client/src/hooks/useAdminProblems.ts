import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPost } from '@/lib/api';
import type { ProblemDetail, ProblemRow } from '@/types/admin';

export function useProblems(status: 'open' | 'resolved') {
  return useQuery({
    queryKey: ['admin', 'problems', 'list', status],
    queryFn: async () => (await apiGet<{ data: ProblemRow[] }>(`/admin/problems?status=${status}`)).data,
    refetchInterval: 60_000, // new reports turn up without a reload
  });
}

export function useProblem(id: number) {
  return useQuery({
    queryKey: ['admin', 'problems', 'detail', id],
    queryFn: async () => (await apiGet<{ data: ProblemDetail }>(`/admin/problems/${id}`)).data,
    retry: false,
  });
}

export function useProblemActions(id: number) {
  const qc = useQueryClient();
  const done = (saved: ProblemDetail) => {
    qc.setQueryData(['admin', 'problems', 'detail', id], saved);
    qc.invalidateQueries({ queryKey: ['admin', 'problems', 'list'] });
  };
  return {
    reply: useMutation({ mutationFn: async (message: string) => (await apiPost<{ data: ProblemDetail }>(`/admin/problems/${id}/reply`, { message })).data, onSuccess: done }),
    resolve: useMutation({ mutationFn: async () => (await apiPost<{ data: ProblemDetail }>(`/admin/problems/${id}/resolve`, {})).data, onSuccess: done }),
  };
}