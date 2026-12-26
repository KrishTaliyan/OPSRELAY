import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '../../lib/apiClient.js';

const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

export const useInsights = (days) =>
  useQuery({
    queryKey: ['insights', days],
    queryFn: () => api.get('/insights', { days, timezone }),
    placeholderData: keepPreviousData,
  });
