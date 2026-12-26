import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/apiClient.js';

export const SESSION_KEY = ['session'];

/** The signed-in user, or null. Restores the session from the cookie after a page reload. */
export const useSession = () =>
  useQuery({
    queryKey: SESSION_KEY,
    queryFn: async () => {
      try {
        return (await api.get('/auth/me')).user;
      } catch (error) {
        if (error.status === 401) return null;
        throw error;
      }
    },
    staleTime: 5 * 60_000,
  });

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (credentials) => api.post('/auth/login', credentials),
    onSuccess: ({ user }) => {
      // Never show one user's cached data to the next.
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_KEY[0] });
      queryClient.setQueryData(SESSION_KEY, user);
    },
  });
}

/**
 * Signs out with a full page load. That clears everything the previous user had in memory, and
 * the next person starts on the overview instead of the page where the last one stopped.
 */
export const useLogout = () =>
  useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSuccess: () => window.location.assign('/login'),
  });
