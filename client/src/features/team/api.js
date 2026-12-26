import { useQuery } from '@tanstack/react-query';
import { useApiMutation } from '../../hooks/useApiMutation.js';
import { api } from '../../lib/apiClient.js';

export const useTeam = (filters = {}) =>
  useQuery({ queryKey: ['users', filters], queryFn: () => api.get('/users', filters) });

const isOperator = ({ role }) => role !== 'VIEWER';

/** Active people who can own work. Used by every assignee, owner and engineer select. */
export const useOperators = () =>
  useQuery({
    queryKey: ['users', { isActive: true }],
    queryFn: () => api.get('/users', { isActive: true }),
    select: (data) => data.items.filter(isOperator),
    staleTime: 60_000,
  });

export const useCreateMember = (options) =>
  useApiMutation((body) => api.post('/users', body), {
    success: (user) => `${user.name} can now sign in.`,
    ...options,
  });

export const useResetPassword = (options) =>
  useApiMutation(({ id, password }) => api.post(`/users/${id}/password`, { password }), {
    success: (user) => `${user.name} has a new password and was signed out everywhere.`,
    ...options,
  });

export const useUpdateMember = (options) =>
  useApiMutation(({ id, ...body }) => api.patch(`/users/${id}`, body), {
    success: (user) => `${user.name} updated.`,
    ...options,
  });
