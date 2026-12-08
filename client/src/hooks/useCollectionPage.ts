import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';
import type { ProductSummary } from '@/types/catalogue';

type CollectionPageData = {
  collection: { name: string; slug: string; description: string | null };
  products: ProductSummary[];
};

export function useCollectionPage(slug: string) {
  return useQuery({
    queryKey: ['collection-page', slug],
    queryFn: async () => (await apiGet<{ data: CollectionPageData }>(`/collections/${encodeURIComponent(slug)}`)).data,
    retry: false, // a 404 means it doesn't exist or is switched off; retrying won't do anything unless fied in the admin
  });
}