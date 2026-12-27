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

/** Whether visitors can sign up, and the demo accounts they may use. */
export const useAuthOptions = () =>
  useQuery({ queryKey: ['auth-options'], queryFn: () => api.get('/auth/options'), staleTime: Infinity });

function useSignIn(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: ({ user }) => {
      // Never show one user's cached data to the next.
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_KEY[0] });
      queryClient.setQueryData(SESSION_KEY, user);
    },
  });
}

export const useLogin = () => useSignIn((credentials) => api.post('/auth/login', credentials));
export const useSignUp = () => useSignIn((details) => api.post('/auth/signup', details));

/**
 * Signs out with a full page load. That clears everything the previous user had in memory, and
 * the next person starts on the overview instead of the page where the last one stopped.
 */
export const useLogout = () =>
  useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSuccess: () => window.location.assign('/login'),
  });
