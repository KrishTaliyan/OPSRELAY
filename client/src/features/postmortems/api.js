import { useQuery } from '@tanstack/react-query';
import { useApiMutation } from '../../hooks/useApiMutation.js';
import { api } from '../../lib/apiClient.js';

/** The postmortem of an incident, or null when none has been written. */
export const usePostmortem = (incidentId) =>
  useQuery({
    queryKey: ['incident', incidentId, 'postmortem'],
    queryFn: async () => {
      try {
        return await api.get(`/incidents/${incidentId}/postmortem`);
      } catch (error) {
        if (error.status === 404) return null;
        throw error;
      }
    },
  });

export const useSavePostmortem = (incidentId, postmortemId, options) =>
  useApiMutation(
    (body) =>
      postmortemId
        ? api.patch(`/postmortems/${postmortemId}`, body)
        : api.post(`/incidents/${incidentId}/postmortem`, body),
    {
      success: (saved) => (saved.status === 'COMPLETED' ? 'Postmortem completed.' : 'Draft saved.'),
      ...options,
    },
  );
