import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '../../lib/apiClient.js';

const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

export const useOverview = (days) =>
  useQuery({
    queryKey: ['dashboard', 'overview', days],
    queryFn: () => api.get('/dashboard/overview', { days, timezone }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

export const useActivityFeed = () =>
  useQuery({
    queryKey: ['dashboard', 'activity'],
    queryFn: () => api.get('/dashboard/activity', { limit: 7 }),
    refetchInterval: 60_000,
  });
