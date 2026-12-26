import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SimilarIncidents } from '../src/features/incidents/SimilarIncidents.jsx';
import { mockApi, renderRoutes, viewer } from './support/render.jsx';

const HOUR = 3_600_000;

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
