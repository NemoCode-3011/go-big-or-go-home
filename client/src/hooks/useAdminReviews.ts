import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPost } from '@/lib/api';
import type { StaffReview } from '@/types/review';

export type ReviewStatus = StaffReview['status'];

export function useStaffReviews(status: ReviewStatus) {
  return useQuery({
    queryKey: ['admin', 'reviews', status],
    queryFn: async () => (await apiGet<{ data: StaffReview[] }>(`/admin/reviews?status=${status}`)).data,
    refetchInterval: 60_000, // new reviews turn up without a reload
  });
}

export function useModerateReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, decision }: { id: number; decision: 'approve' | 'reject' }) =>
      apiPost(`/admin/reviews/${id}/${decision}`, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'reviews'] });
      qc.invalidateQueries({ queryKey: ['admin', 'badges'] });
    },
  });
}
