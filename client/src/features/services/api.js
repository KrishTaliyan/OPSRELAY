import { useQuery } from '@tanstack/react-query';
import { useApiMutation } from '../../hooks/useApiMutation.js';
import { api } from '../../lib/apiClient.js';

export const useServices = (filters = {}) =>
  useQuery({ queryKey: ['services', filters], queryFn: () => api.get('/services', filters) });

export const toServiceOptions = (services = []) =>
  services.map(({ id, name, isActive }) => ({ value: id, label: isActive ? name : `${name} (retired)` }));

/** Options for list filters, which should also find records of retired services. */
export const useServiceOptions = () => toServiceOptions(useServices().data?.items);

export const useService = (id) =>
  useQuery({ queryKey: ['service', id], queryFn: () => api.get(`/services/${id}`) });

export const useSaveService = (id, options) =>
  useApiMutation((body) => (id ? api.patch(`/services/${id}`, body) : api.post('/services', body)), {
    success: (service) => `${service.name} saved.`,
    ...options,
  });

export const useRetireService = (id, options) =>
  useApiMutation(() => api.delete(`/services/${id}`), {
    success: (service) => `${service.name} retired.`,
    ...options,
  });
