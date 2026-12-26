import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '../components/feedback/Toast.jsx';
import { SESSION_KEY } from '../features/auth/api.js';

/**
 * A mutation that reports its outcome and refreshes what is on screen.
 *
 * Records are heavily related (a status change affects the incident, dashboard, service health
 * and handoffs), so every cached query except the session is marked stale. Only the ones
 * currently displayed are refetched.
 */
export function useApiMutation(mutationFn, { success, onSuccess, onError, silentError = false } = {}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn,
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== SESSION_KEY[0] });
      if (success) toast.success(typeof success === 'function' ? success(data, variables) : success);
      onSuccess?.(data, variables);
    },
    onError: (error, variables) => {
      // The session watcher already explains a lost session.
      if (!silentError && error.status !== 401) toast.error(error.message);
      onError?.(error, variables);
    },
  });
}
