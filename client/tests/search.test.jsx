import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SearchLauncher } from '../src/features/search/SearchLauncher.jsx';
import { maya, mockApi, renderRoutes, viewer } from './support/render.jsx';

const results = {
  incidents: [{ id: 'i-1', incidentNumber: 'OPS-2026-0001', title: 'Checkout is failing', severity: 'HIGH', status: 'OPEN' }],
  handoffs: [],
  runbooks: [{ id: 'r-1', title: 'Restart checkout workers', service: { name: 'Payments' } }],
  services: [],
  people: [],
};
const none = { incidents: [], handoffs: [], runbooks: [], services: [], people: [] };
const routes = [{ path: '*', element: <SearchLauncher /> }];

const open = async (user, responses = {}) => {
  const api = mockApi(responses);
  const { router } = renderRoutes(routes, { user });
  await userEvent.keyboard('{Control>}k{/Control}');
  return { api, router, input: await screen.findByRole('combobox', { name: 'Search everything' }) };
};
const selected = () => screen.getByRole('option', { selected: true });

describe('command palette', () => {
  it('opens with Ctrl+K, finds records and opens one from the keyboard', async () => {
    const { api, router, input } = await open(maya, { 'GET /search': results });
    await userEvent.type(input, 'checkout');
    expect(await screen.findByRole('option', { name: /Checkout is failing/ })).toBeVisible();
    // One request for the finished word, not one per letter.
    expect(api.get).toHaveBeenCalledExactlyOnceWith('/search', { q: 'checkout' });

    expect(selected()).toHaveTextContent('Checkout is failing');
    await userEvent.keyboard('{ArrowDown}');
    expect(selected()).toHaveTextContent('Restart checkout workers');
    expect(input).toHaveAttribute('aria-activedescendant', selected().id);
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/runbooks/r-1'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('jumps to pages without asking the server, and wraps around', async () => {
    const { api, router } = await open(maya);
    await userEvent.keyboard('{ArrowUp}');
    expect(selected()).toHaveTextContent('Incoming handoffs');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/incidents'));
    expect(api.get).not.toHaveBeenCalled();
  });

  it('offers viewers no actions and says when nothing matches', async () => {
    const { input } = await open(viewer, { 'GET /search': none });
    expect(screen.queryByRole('option', { name: 'Report incident' })).not.toBeInTheDocument();
    await userEvent.type(input, 'zzzz');
    expect(await screen.findByText('Nothing matches “zzzz”.')).toBeVisible();
  });
});
