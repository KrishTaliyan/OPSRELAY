import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useApiMutation } from '../../hooks/useApiMutation.js';
import { api } from '../../lib/apiClient.js';

export const useRunbooks = (filters) =>
  useQuery({
    queryKey: ['runbooks', filters],
    queryFn: () => api.get('/runbooks', filters),
    placeholderData: keepPreviousData,
  });

export const useRunbook = (id) =>
  useQuery({ queryKey: ['runbook', id], queryFn: () => api.get(`/runbooks/${id}`) });

export const useSaveRunbook = (id, options) =>
  useApiMutation((body) => (id ? api.patch(`/runbooks/${id}`, body) : api.post('/runbooks', body)), {
    success: 'Runbook saved.',
    ...options,
  });
