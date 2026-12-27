import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DashboardPage } from '../src/features/dashboard/DashboardPage.jsx';
import { maya, mockApi, page, renderRoutes, viewer } from './support/render.jsx';

const soon = new Date(Date.now() + 60 * 60_000).toISOString();
const incident = {
  id: 'i-1',
  incidentNumber: 'OPS-2026-0001',
  title: 'Checkout is failing',
  severity: 'CRITICAL',
  status: 'INVESTIGATING',
  environment: 'PRODUCTION',
  service: { id: 's-1', name: 'Payments' },
  assignee: { id: maya.id, name: maya.name },
  sla: { state: 'ON_TRACK', isResolved: false, deadlineAt: soon, remainingMs: 3_600_000, targetMinutes: 120 },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};
const overview = {
  kpis: {
    activeIncidents: 1,
    unassignedIncidents: 0,
    criticalIncidents: 1,
    slaBreaches: 0,
    resolvedIncidents: 4,
    pendingHandoffs: 0,
    incomingUnacknowledged: 0,
    openActionItems: 0,
  },
  charts: { bySeverity: [], byStatus: [], trend: [] },
  activeIncidents: [incident],
  services: [
    { id: 's-1', name: 'Payments', health: 'OUTAGE', activeIncidentCount: 1 },
    { id: 's-2', name: 'Search', health: 'OPERATIONAL', activeIncidentCount: 0 },
  ],
  handoffs: { awaiting: [], incoming: [], recentlyPublished: [] },
  myActionItems: [],
  workload: [],
};
const open = (user, data = overview) => {
  const api = mockApi({
    'GET /dashboard/overview': data,
    'GET /dashboard/activity': { items: [] },
    'GET /incidents': page([incident]),
  });
  renderRoutes([{ path: '/', element: <DashboardPage /> }], { user });
  return api;
};

describe('home page', () => {
  it('puts an engineer’s own work first', async () => {
    const api = open(maya);
    expect(await screen.findByRole('region', { name: 'Your incidents' })).toBeVisible();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Maya');
    expect(api.get).toHaveBeenCalledWith('/incidents', expect.objectContaining({ assigneeId: maya.id, status: 'ACTIVE' }));
  });

  it('tells a viewer what is working, without work queues', async () => {
    const api = open(viewer);
    expect(await screen.findByRole('heading', { name: '1 of 2 services has a problem' })).toBeVisible();
    expect(screen.getByText(/Being investigated now/)).toBeVisible();
    expect(screen.queryByText('Your open actions')).not.toBeInTheDocument();
    expect(screen.queryByText('Who has open work')).not.toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalledWith('/incidents', expect.anything());
  });

  it('says so when every service is fine', async () => {
    open(viewer, { ...overview, services: [overview.services[1]], activeIncidents: [], kpis: { ...overview.kpis, activeIncidents: 0 } });
    expect(await screen.findByRole('heading', { name: 'All services are working' })).toBeVisible();
    expect(screen.getByText('No incidents are open.')).toBeVisible();
  });

  it('gives an administrator the whole team', async () => {
    open({ ...maya, role: 'ADMIN' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Overview' })).toBeVisible();
    expect(await screen.findByText('Who has open work')).toBeVisible();
  });
});
