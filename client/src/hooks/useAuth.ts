import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiGet, apiPost } from '@/lib/api';
import type { User } from '@/types/auth';

// Who's logged in? One cached query shared by the whole app (navbar, account, checkout…)
export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: () => apiGet<{ data: User | null }>('/auth/me'),
    staleTime: 5 * 60_000,
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () => apiPost('/auth/logout'),
    onSuccess: () => {
      queryClient.setQueryData(['me'], { data: null }); // update the cache: nobody's logged in
      navigate('/');
    },
  });
}