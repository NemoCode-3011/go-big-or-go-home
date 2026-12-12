import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPost } from '@/lib/api';
import type { ProductReviews, ReviewEligibility } from '@/types/review';

// Approved reviews, 10 at a time; "Show more" loads the next page
export function useProductReviews(productId: number) {
  return useInfiniteQuery({
    queryKey: ['reviews', productId],
    queryFn: async ({ pageParam }) =>
      (await apiGet<{ data: ProductReviews }>('/reviews', { productId, page: pageParam })).data,
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.reviews.length === last.pageSize ? pages.length + 1 : undefined),
  });
}

// Only asked when someone is signed in
export function useReviewEligibility(productId: number, signedIn: boolean) {
  return useQuery({
    queryKey: ['reviews', productId, 'eligibility'],
    queryFn: async () => (await apiGet<{ data: ReviewEligibility }>('/reviews/eligibility', { productId })).data,
    enabled: signedIn,
  });
}

export function useSubmitReview(productId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (review: { rating: number; title: string; body: string }) => apiPost('/reviews', { productId, ...review }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reviews', productId, 'eligibility'] }),
  });
}
