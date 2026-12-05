import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';
import type { Address } from '@/types/account';

export function useAddresses(enabled = true) {
  return useQuery({
    queryKey: ['addresses'],
    queryFn: () => apiGet<{ data: Address[] }>('/account/addresses'),
    enabled,
  });
}