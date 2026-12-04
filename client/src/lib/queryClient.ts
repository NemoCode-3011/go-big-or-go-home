import { QueryClient } from '@tanstack/react-query';

// One shared cache for all server data.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000, // data counts as fresh for 30s, so revisiting a page doesn't refetch instantly
      retry: 1, // retry a failed request once, then show the error state
      refetchOnWindowFocus: false,
    },
  },
});