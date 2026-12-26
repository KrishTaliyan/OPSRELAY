import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SimilarIncidents } from '../src/features/incidents/SimilarIncidents.jsx';
import { InsightsPage } from '../src/features/insights/InsightsPage.jsx';
import { mockApi, renderRoutes, viewer } from './support/render.jsx';

const HOUR = 3_600_000;
const figures = {
  reported: 6,
  resolved: 4,
  medianAcknowledgeMs: HOUR / 4,
  medianResolveMs: 2 * HOUR,
  slaMetRatio: 0.75,
  handoffs: 0,
  medianAcceptMs: null,
  continuityRatio: null,
};
const grid = Array.from({ length: 7 }, () => Array(8).fill(0));
grid[0][6] = 4;
grid[2][3] = 2;
const insights = {
  days: 30,
  current: figures,
  previous: { ...figures, medianResolveMs: 3 * HOUR, slaMetRatio: 0.9, medianAcknowledgeMs: null },
  services: [{ id: 's-1', name: 'Payments', reported: 6, resolved: 4, medianResolveMs: 2 * HOUR, slaMetRatio: 0.75 }],
  reportedByHour: grid,
  passedAround: [
    { id: 'i-1', incidentNumber: 'OPS-2026-0001', title: 'Checkout is failing', severity: 'HIGH', status: 'OPEN', handoffs: 3 },
  ],
};

describe('insights', () => {
  const routes = [{ path: '/insights', element: <InsightsPage /> }];
  const tile = async (label) => within((await screen.findByText(label, { selector: 'dt' })).parentElement);

  it('compares each figure and says what is missing', async () => {
    mockApi({ 'GET /insights': insights });
    renderRoutes(routes, { path: '/insights', user: viewer });
    const resolve = await tile('Time to resolve');
    expect(resolve.getByText('2h')).toBeVisible();
    // Faster is better, although the number went down.
    expect(resolve.getByText('Down')).toHaveClass('text-ok');
    expect((await tile('Resolved within SLA')).getByText('Down')).toHaveClass('text-crit');
    expect((await tile('Incidents reported')).getByText('Same as the 30 days before')).toBeVisible();
    expect((await tile('Time to acknowledge')).getByText(/Nothing to compare/)).toBeVisible();
    expect((await tile('Time to accept a handoff')).getByText('No handoff accepted yet')).toBeVisible();
    expect(screen.getByText(/Handed over 3 times/)).toBeVisible();
  });

  it('describes the busiest time in words and as a table', async () => {
    mockApi({ 'GET /insights': insights });
    renderRoutes(routes, { path: '/insights', user: viewer });
    expect(await screen.findByText('Busiest: Monday, 18:00 to 21:00, with 4 of 6.')).toBeVisible();
    const table = screen.getByRole('table', { name: 'Reported incidents by weekday and time of day' });
    expect(within(table).getAllByRole('row')).toHaveLength(8);
  });

  it('keeps the chosen period in the address', async () => {
    const api = mockApi({ 'GET /insights': insights });
    const { router } = renderRoutes(routes, { path: '/insights', user: viewer });
    await userEvent.click(await screen.findByRole('button', { name: '90 days' }));
    expect(router.state.location.search).toBe('?days=90');
    expect(api.get).toHaveBeenLastCalledWith('/insights', expect.objectContaining({ days: '90' }));
  });
});

describe('similar incidents', () => {
  const routes = [{ path: '/', element: <SimilarIncidents incidentId="i-1" /> }];

  it('shows what fixed it and why it matched', async () => {
    mockApi({
      'GET /incidents/i-1/similar': {
        items: [
          {
            id: 'i-2',
            incidentNumber: 'OPS-2026-0002',
            title: 'Email queue blocked',
            severity: 'MEDIUM',
            service: { id: 's-1', name: 'Notifications' },
            resolvedAt: new Date().toISOString(),
            timeToResolveMs: 2 * HOUR,
            reasons: ['same service', 'tag “queue”'],
            fix: { source: 'POSTMORTEM', text: 'Removed the bad message.' },
          },
        ],
      },
    });
    renderRoutes(routes, { user: viewer });
    expect(await screen.findByText('Removed the bad message.')).toBeVisible();
    expect(screen.getByText('What fixed it, from the postmortem')).toBeVisible();
    expect(screen.getByText('In common: same service and tag “queue”.')).toBeVisible();
  });

  it('stays out of the way when nothing matches', async () => {
    const api = mockApi({ 'GET /incidents/i-1/similar': { items: [] } });
    renderRoutes(routes, { user: viewer });
    await expect.poll(() => api.get.mock.calls.length).toBe(1);
    expect(screen.queryByText('Seen before')).not.toBeInTheDocument();
  });
});
