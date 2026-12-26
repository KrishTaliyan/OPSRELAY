import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useApiMutation } from '../../hooks/useApiMutation.js';
import { api } from '../../lib/apiClient.js';

export const useIncidents = (filters) =>
  useQuery({
    queryKey: ['incidents', filters],
    queryFn: () => api.get('/incidents', filters),
    // Keep showing the current page while the next one loads.
    placeholderData: keepPreviousData,
  });

export const useIncident = (id) =>
  useQuery({
    queryKey: ['incident', id],
    queryFn: () => api.get(`/incidents/${id}`),
    refetchInterval: 60_000,
  });

export const useIncidentComments = (id) =>
  useQuery({
    queryKey: ['incident', id, 'comments'],
    queryFn: () => api.get(`/incidents/${id}/comments`, { limit: 100 }),
  });

export const useIncidentActivities = (id) =>
  useQuery({
    queryKey: ['incident', id, 'activities'],
    queryFn: () => api.get(`/incidents/${id}/activities`, { limit: 100 }),
  });

/** Past incidents rarely change, so this is not refetched while the page stays open. */
export const useSimilarIncidents = (id) =>
  useQuery({
    queryKey: ['incident', id, 'similar'],
    queryFn: () => api.get(`/incidents/${id}/similar`),
    staleTime: 5 * 60_000,
  });

export const useCreateIncident = (options) =>
  useApiMutation((body) => api.post('/incidents', body), {
    success: (incident) => `${incident.incidentNumber} reported.`,
    ...options,
  });

export const useUpdateIncident = (id, options) =>
  useApiMutation((body) => api.patch(`/incidents/${id}`, body), { success: 'Incident updated.', ...options });

export const useChangeStatus = (id, options) =>
  useApiMutation((body) => api.patch(`/incidents/${id}/status`, body), {
    success: 'Status updated.',
    ...options,
  });

export const useAddComment = (id, options) =>
  useApiMutation((body) => api.post(`/incidents/${id}/comments`, body), { success: 'Note added.', ...options });
