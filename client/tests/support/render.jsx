import { render } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import { Providers } from '../../src/app/providers.jsx';
import { SESSION_KEY } from '../../src/features/auth/api.js';
import { api, ApiError } from '../../src/lib/apiClient.js';

export const maya = { id: 'u-maya', name: 'Maya Chen', email: 'maya@test.local', role: 'ENGINEER' };
export const daniel = { id: 'u-daniel', name: 'Daniel Okafor', email: 'daniel@test.local', role: 'ENGINEER' };
export const viewer = { id: 'u-viewer', name: 'Priya Nair', email: 'priya@test.local', role: 'VIEWER' };

export const page = (items) => ({
  items,
  pagination: { page: 1, limit: 20, total: items.length, totalPages: 1 },
});

/**
 * Replaces the network with fixed answers, keyed by "METHOD /path". A value may be data, an
 * ApiError to reject with, or a function of the request. Unexpected requests fail loudly.
 */
export function mockApi(responses) {
  for (const method of ['get', 'getText', 'post', 'patch', 'delete']) {
    vi.spyOn(api, method).mockImplementation(async (url, payload) => {
      const key = `${method === 'getText' ? 'GET' : method.toUpperCase()} ${url}`;
      if (!(key in responses)) throw new Error(`Unexpected request: ${key}`);
      const response = responses[key];
      const result = typeof response === 'function' ? await response(payload) : response;
      if (result instanceof ApiError) throw result;
      return result;
    });
  }
  return api;
}

/** Renders `routes` at `path`, as `user` when one is given. */
export function renderRoutes(routes, { path = '/', user } = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
  if (user !== undefined) client.setQueryData(SESSION_KEY, user);
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <Providers client={client}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return { router };
}
