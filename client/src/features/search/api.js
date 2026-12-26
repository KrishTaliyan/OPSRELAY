import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '../../lib/apiClient.js';

export const MIN_SEARCH_LENGTH = 2;

export const useGlobalSearch = (text) =>
  useQuery({
    queryKey: ['search', text],
    queryFn: () => api.get('/search', { q: text }),
    enabled: text.length >= MIN_SEARCH_LENGTH,
    placeholderData: keepPreviousData,
  });
