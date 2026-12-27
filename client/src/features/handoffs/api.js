import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiMutation } from '../../hooks/useApiMutation.js';
import { api } from '../../lib/apiClient.js';

export const useHandoffs = (filters) =>
  useQuery({
    queryKey: ['handoffs', filters],
    queryFn: () => api.get('/handoffs', filters),
    placeholderData: keepPreviousData,
  });

/** Number of published handoffs waiting for the signed-in user. */
export const useIncomingCount = () =>
  useQuery({
    queryKey: ['handoffs', 'incoming-count'],
    queryFn: () => api.get('/handoffs', { box: 'incoming', status: 'PUBLISHED', limit: 1 }),
    select: (data) => data.pagination.total,
    refetchInterval: 60_000,
  });

export const useHandoff = (id) =>
  useQuery({ queryKey: ['handoff', id], queryFn: () => api.get(`/handoffs/${id}`), refetchInterval: 60_000 });

/** Unresolved incidents of the engineer who is handing over. */
export const useSuggestedIncidents = (outgoingEngineerId) =>
  useQuery({
    queryKey: ['handoffs', 'suggested-incidents', outgoingEngineerId],
    queryFn: () => api.get('/handoffs/suggested-incidents', { outgoingEngineerId }),
    enabled: Boolean(outgoingEngineerId),
  });

/**
 * Checks an unsaved handoff. `facts` only says what has been filled in, so it changes when a
 * field becomes filled or empty, not on every keystroke.
 */
export const useContinuityCheck = (facts) =>
  useQuery({
    queryKey: ['handoffs', 'check', facts],
    queryFn: () => api.post('/handoffs/check', facts),
    enabled: Boolean(facts.outgoingEngineerId),
    placeholderData: keepPreviousData,
  });

/** Handoff commands answer with the updated record, which goes straight into the cache. */
function useHandoffCommand(command, { onSuccess, ...options } = {}) {
  const queryClient = useQueryClient();
  return useApiMutation(command, {
    ...options,
    onSuccess: (handoff, variables) => {
      queryClient.setQueryData(['handoff', handoff.id], handoff);
      onSuccess?.(handoff, variables);
    },
  });
}

export const useSaveHandoff = (id, options) =>
  useHandoffCommand((body) => (id ? api.patch(`/handoffs/${id}`, body) : api.post('/handoffs', body)), options);

export const usePublishHandoff = (options) =>
  useHandoffCommand((id) => api.post(`/handoffs/${id}/publish`), {
    success: (handoff) => `Published. ${handoff.incomingEngineer.name} can now review it.`,
    ...options,
  });

export const useAcknowledgeHandoff = (id, options) =>
  useHandoffCommand((body) => api.post(`/handoffs/${id}/acknowledge`, body), {
    // An administrator can acknowledge for the incoming engineer, who is still the new owner.
    success: ({ acknowledgedBy, incomingEngineer }) =>
      acknowledgedBy.id === incomingEngineer.id
        ? 'Handoff acknowledged. You now own this shift.'
        : `Handoff acknowledged. ${incomingEngineer.name} now owns this shift.`,
    ...options,
  });

export const useCompleteHandoff = (id, options) =>
  useHandoffCommand((body) => api.post(`/handoffs/${id}/complete`, body), {
    success: 'Handoff completed.',
    ...options,
  });

export const useUpdateActionItem = (handoffId, options) =>
  useHandoffCommand(
    ({ itemId, status }) => api.patch(`/handoffs/${handoffId}/action-items/${itemId}`, { status }),
    { success: 'Action updated.', ...options },
  );

export const useDeleteHandoff = (options) =>
  useApiMutation((id) => api.delete(`/handoffs/${id}`), { success: 'Draft deleted.', ...options });
