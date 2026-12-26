import { QueryClient } from '@tanstack/react-query';

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        // Retrying cannot fix a 4xx answer. Network and server errors get one more chance.
        retry: (failures, error) => failures < 1 && !(error.status >= 400 && error.status < 500),
      },
    },
  });
