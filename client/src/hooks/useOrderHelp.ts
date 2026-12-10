import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPost } from '@/lib/api';
import type { OrderProblem, ProblemReason } from '@/types/order';
import type { ReturnReason, ReturnsInfo } from '@/types/order';


// Guests prove the order is theirs with the token from Order lookup; signed-in owners don't need one
const withToken = (url: string, token?: string) => (token ? `${url}?t=${encodeURIComponent(token)}` : url);

export function useOrderProblems(reference: string, token?: string) {
  return useQuery({
    queryKey: ['order-problems', reference],
    queryFn: async () => (await apiGet<{ data: OrderProblem[] }>(withToken(`/orders/${reference}/problems`, token))).data,
  });
}

// Sends text and photos together, as a form upload
const toForm = (fields: Record<string, string>, photos: File[]) => {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  for (const photo of photos) form.append('images', photo);
  return form;
};

export function useOrderHelpActions(reference: string, token?: string, onChanged?: () => void) {
  const qc = useQueryClient();
  const setProblems = (problems: OrderProblem[]) => qc.setQueryData(['order-problems', reference], problems);

  return {
    cancel: useMutation({
      mutationFn: () => apiPost(withToken(`/orders/${reference}/cancel`, token), {}),
      onSuccess: () => onChanged?.(),
    }),
    report: useMutation({
      mutationFn: async ({ reason, message, photos }: { reason: ProblemReason; message: string; photos: File[] }) =>
        (await apiPost<{ data: OrderProblem[] }>(withToken(`/orders/${reference}/problems`, token), toForm({ reason, message }, photos))).data,
      onSuccess: setProblems,
    }),
    reply: useMutation({
      mutationFn: async ({ problemId, message, photos }: { problemId: number; message: string; photos: File[] }) =>
        (await apiPost<{ data: OrderProblem[] }>(withToken(`/orders/${reference}/problems/${problemId}/messages`, token), toForm({ message }, photos))).data,
      onSuccess: setProblems,
    }),
    // Reading the conversation clears the badges
    markSeen: useMutation({
      mutationFn: (problemId: number) => apiPost(withToken(`/orders/${reference}/problems/${problemId}/seen`, token), {}),
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: ['order-problems', reference] });
        qc.invalidateQueries({ queryKey: ['account-notifications'] });
        qc.invalidateQueries({ queryKey: ['my-orders'] });
      },
    }),
  };
}

// Signed-in customers only: unread staff replies across all their orders
export function useAccountNotifications(signedIn: boolean) {
  return useQuery({
    queryKey: ['account-notifications'],
    queryFn: async () => (await apiGet<{ data: { unreadReplies: number } }>('/account/notifications')).data,
    enabled: signedIn,
    refetchInterval: 2 * 60_000,
    refetchOnWindowFocus: true,
  });
}


export function useOrderReturns(reference: string, token?: string) {
  return useQuery({
    queryKey: ['order-returns', reference],
    queryFn: async () => (await apiGet<{ data: ReturnsInfo }>(withToken(`/orders/${reference}/returns`, token))).data,
  });
}

export function useRequestReturn(reference: string, token?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { reason: ReturnReason; details: string; items: { orderItemId: number; quantity: number }[]; photos: File[] }) => {
      const form = toForm({ reason: input.reason, details: input.details, items: JSON.stringify(input.items) }, input.photos);
      return (await apiPost<{ data: ReturnsInfo }>(withToken(`/orders/${reference}/returns`, token), form)).data;
    },
    onSuccess: (info) => qc.setQueryData(['order-returns', reference], info),
  });
}