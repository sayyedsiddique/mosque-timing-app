import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 30,
      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      refetchOnMount: true,
    },
    mutations: {
      retry: false,
    },
  },
});

// Configuration	Description
// staleTime	Data remains fresh for 5 minutes
// gcTime	Inactive cached data is retained for 30 minutes
// retry	Retry failed queries once
// refetchOnWindowFocus	Disable focus-based refetching
// refetchOnReconnect	Refetch stale queries after network reconnection
// refetchOnMount	Refetch stale data when a component mounts
