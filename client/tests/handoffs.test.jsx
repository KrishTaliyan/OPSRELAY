import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { AcknowledgePage } from '../src/features/handoffs/AcknowledgePage.jsx';
import { CreateHandoffPage } from '../src/features/handoffs/HandoffFormPages.jsx';
import { handoffToText } from '../src/features/handoffs/handoffText.js';
import { HandoffPage } from '../src/features/handoffs/HandoffPage.jsx';
import { IncomingHandoffsPage } from '../src/features/handoffs/IncomingHandoffsPage.jsx';
import { daniel, maya, mockApi, page, renderRoutes, viewer } from './support/render.jsx';

const now = new Date().toISOString();
const service = { id: 's-1', name: 'Payment Service', isActive: true };
const incident = {
  id: 'i-1',
  incidentNumber: 'OPS-2026-0001',
  title: 'Checkout is failing',
  severity: 'CRITICAL',
  status: 'INVESTIGATING',
  service,
  assignee: maya,
  updatedAt: now,
};
const snapshot = (number, title, overrides = {}) => ({
  incidentId: `i-${number}`,
  incidentNumber: `OPS-2026-000${number}`,
  title,
  severity: 'HIGH',
  status: 'INVESTIGATING',
  environment: 'PRODUCTION',
  serviceName: 'Payment Service',
  assigneeName: maya.name,
  lastUpdatedAt: now,
  latestNote: null,
  investigationContext: 'Workers are stuck.',
  blocker: 'Waiting for approval.',
  nextAction: 'Restart them.',
  current: { severity: 'HIGH', status: 'INVESTIGATING', assigneeName: maya.name, updatedAt: now },
  ...overrides,
});
const noPermissions = {
  canEdit: false,
  canAcknowledge: false,
  canComplete: false,
  completionNeedsReason: false,
  updatableActionItemIds: [],
};
const published = {
  id: 'h-1',
  title: 'Day to night shift',
  status: 'PUBLISHED',
  shiftStartAt: now,
  shiftEndAt: now,
  outgoingEngineer: maya,
  incomingEngineer: daniel,
  createdBy: maya,
  createdAt: now,
  publishedBy: maya,
  publishedAt: now,
  summary: 'Payments are stuck.',
  operationalFocus: '',
  blockers: '',
  notes: '',
  incidentCount: 2,
  actionItemCount: 1,
  openActionItemCount: 1,
  incidentSnapshots: [snapshot(1, 'Checkout is failing'), snapshot(2, 'Refunds are failing')],
  actionItems: [{ id: 'a-1', description: 'Restart workers', owner: daniel, status: 'PENDING' }],
  continuity: null,
  takeoverIncidents: [],
  events: [{ id: 'e-1', type: 'PUBLISHED', description: 'Published with 2 incident snapshots', actor: maya, createdAt: now }],
  permissions: { ...noPermissions, canAcknowledge: true },
};
const acknowledged = {
  ...published,
  status: 'ACKNOWLEDGED',
  acknowledgedBy: daniel,
  acknowledgedAt: now,
  permissions: { ...noPermissions, updatableActionItemIds: ['a-1'] },
};

const routes = [
  { path: '/handoffs/new', element: <CreateHandoffPage /> },
  { path: '/handoffs/incoming', element: <IncomingHandoffsPage /> },
  { path: '/handoffs/:id', element: <HandoffPage /> },
  { path: '/handoffs/:id/acknowledge', element: <AcknowledgePage /> },
];

describe('handoff creation', () => {
  const lookups = {
    'GET /users': { items: [maya, daniel, viewer] },
    'GET /services': { items: [service] },
    'GET /incidents': page([incident]),
    'GET /handoffs/suggested-incidents': { items: [] },
    'POST /handoffs/check': { passed: 2, total: 2, gaps: [] },
  };
  const publishButton = () => screen.getByRole('button', { name: 'Publish handoff' });

  it('needs an incoming engineer, a summary and an incident before publishing', async () => {
    const api = mockApi(lookups);
    renderRoutes(routes, { path: '/handoffs/new', user: maya });
    expect(await screen.findByLabelText('Outgoing engineer')).toHaveValue(maya.name);
    await userEvent.click(publishButton());
    expect(await screen.findByText('Choose the incoming engineer.')).toBeVisible();

    await userEvent.type(screen.getByLabelText(/Title/), 'Day to night');
    const incoming = screen.getByLabelText(/Incoming engineer/);
    // Neither yourself nor a viewer can take over.
    expect([...incoming.options].map((option) => option.text)).toEqual(['Choose who takes over', daniel.name]);
    await userEvent.selectOptions(incoming, daniel.id);
    await userEvent.click(publishButton());
    expect(await screen.findByText('Write a summary before publishing.')).toBeVisible();
    expect(screen.getByText('Select at least one unresolved incident.')).toBeVisible();
    expect(api.post).not.toHaveBeenCalledWith('/handoffs', expect.anything());
  });

  it('sends incident ids and notes, but no incident facts, then publishes', async () => {
    const api = mockApi({
      ...lookups,
      'POST /handoffs': { ...published, status: 'DRAFT' },
      'POST /handoffs/h-1/publish': published,
      'GET /handoffs/h-1': published,
    });
    renderRoutes(routes, { path: '/handoffs/new', user: maya });
    await userEvent.type(await screen.findByLabelText(/Title/), 'Day to night');
    await userEvent.selectOptions(screen.getByLabelText(/Incoming engineer/), daniel.id);
    await userEvent.type(screen.getByLabelText(/Shift summary/), 'Payments are stuck.');
    await userEvent.click(await screen.findByRole('checkbox', { name: /Checkout is failing/ }));
    await userEvent.type(screen.getByLabelText('Blocker'), 'Needs approval');
    await userEvent.click(publishButton());

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/handoffs/h-1/publish'));
    const [, body] = api.post.mock.calls.find(([url]) => url === '/handoffs');
    expect(body.incidents).toEqual([
      { incidentId: 'i-1', investigationContext: '', blocker: 'Needs approval', nextAction: '' },
    ]);
    expect(await screen.findByRole('heading', { name: 'Day to night shift' })).toBeVisible();
  });

  it('offers your own open incidents, and never sends unsaved text to the check', async () => {
    const own = { ...incident, id: 'i-9', incidentNumber: 'OPS-2026-0009', title: 'Forgotten outage', latestNote: null };
    const leftBehind = {
      code: 'LEFT_BEHIND',
      message: 'Still assigned to the outgoing engineer, but not in this handoff.',
      incidentId: 'i-9',
      incidentNumber: 'OPS-2026-0009',
    };
    const api = mockApi({
      ...lookups,
      'GET /handoffs/suggested-incidents': { items: [own] },
      'POST /handoffs/check': ({ incidents }) =>
        incidents.length ? { passed: 4, total: 4, gaps: [] } : { passed: 1, total: 2, gaps: [leftBehind] },
    });
    renderRoutes(routes, { path: '/handoffs/new', user: maya });
    expect(await screen.findByText('1 open incident assigned to you')).toBeVisible();
    expect(await screen.findByText('1 of 2 answered')).toBeVisible();

    await userEvent.type(screen.getByLabelText(/Shift summary/), 'Secret so far');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('No open questions.')).toBeVisible();
    expect(screen.queryByText('1 open incident assigned to you')).not.toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Selected incidents' })).getByText('Forgotten outage')).toBeVisible();
    expect(api.post).toHaveBeenLastCalledWith('/handoffs/check', {
      outgoingEngineerId: maya.id,
      hasSummary: true,
      incidents: [{ incidentId: 'i-9', hasContext: false, hasNextAction: false }],
    });
    expect(JSON.stringify(api.post.mock.calls)).not.toContain('Secret');
  });
});

describe('handoff details', () => {
  it('shows the status, the frozen snapshot, and what has changed since', async () => {
    const changed = snapshot(1, 'Checkout is failing', {
      current: { severity: 'LOW', status: 'RESOLVED', assigneeName: null, updatedAt: now },
    });
    mockApi({ 'GET /handoffs/h-1': { ...published, permissions: noPermissions, incidentSnapshots: [changed] } });
    renderRoutes(routes, { path: '/handoffs/h-1', user: viewer });

    expect(await screen.findByRole('list', { name: 'Handoff progress' })).toBeVisible();
    expect(screen.getAllByText('Published')[0]).toBeVisible();
    const card = screen.getByRole('article');
    expect(card).toHaveTextContent('HighInvestigating');
    expect(card).toHaveTextContent('status is Resolved, severity is Low, no longer assigned');
    expect(screen.queryByRole('link', { name: 'Review and acknowledge' })).not.toBeInTheDocument();
  });

  it('lets a permitted user update an action item', async () => {
    const api = mockApi({
      'GET /handoffs/h-1': acknowledged,
      'PATCH /handoffs/h-1/action-items/a-1': acknowledged,
    });
    renderRoutes(routes, { path: '/handoffs/h-1', user: daniel });
    await userEvent.selectOptions(await screen.findByLabelText('Status of “Restart workers”'), 'COMPLETED');
    expect(api.patch).toHaveBeenCalledWith('/handoffs/h-1/action-items/a-1', { status: 'COMPLETED' });
  });
});

describe('acknowledgement', () => {
  it('unlocks after every incident is reviewed, then records the note', async () => {
    let current = published;
    const api = mockApi({
      'GET /handoffs/h-1': () => current,
      'POST /handoffs/h-1/acknowledge': () => {
        current = acknowledged;
        return acknowledged;
      },
    });
    const { router } = renderRoutes(routes, { path: '/handoffs/h-1/acknowledge', user: daniel });
    const button = await screen.findByRole('button', { name: 'Acknowledge handoff' });
    expect(button).toBeDisabled();
    await userEvent.click(screen.getByLabelText('I have reviewed OPS-2026-0001'));
    expect(button).toBeDisabled();
    await userEvent.click(screen.getByLabelText('I have reviewed OPS-2026-0002'));
    await userEvent.type(screen.getByLabelText('Confirmation note (optional)'), 'Got it');
    await userEvent.click(button);

    expect(await screen.findByText('Handoff acknowledged. You now own this shift.')).toBeVisible();
    expect(api.post).toHaveBeenCalledWith('/handoffs/h-1/acknowledge', {
      note: 'Got it',
      takeOver: false,
    });
    expect(router.state.location.pathname).toBe('/handoffs/h-1');
  });

  it('names the incoming engineer as the owner when an administrator acknowledges for them', async () => {
    const admin = { id: 'u-admin', name: 'Alex Admin', email: 'admin@test.local', role: 'ADMIN' };
    mockApi({
      'GET /handoffs/h-1': published,
      'POST /handoffs/h-1/acknowledge': { ...acknowledged, acknowledgedBy: admin },
    });
    renderRoutes(routes, { path: '/handoffs/h-1/acknowledge', user: admin });
    await userEvent.click(await screen.findByLabelText('I have reviewed OPS-2026-0001'));
    await userEvent.click(screen.getByLabelText('I have reviewed OPS-2026-0002'));
    await userEvent.click(screen.getByRole('button', { name: 'Acknowledge handoff' }));

    expect(await screen.findByText('Handoff acknowledged. Daniel Okafor now owns this shift.')).toBeVisible();
    expect(screen.queryByText(/You now own this shift/)).not.toBeInTheDocument();
  });

  it('shows what the handoff leaves open, and lets the engineer decline the incidents', async () => {
    const gap = { code: 'NO_NEXT_ACTION', message: 'There is no recommended next action.', incidentId: 'i-1', incidentNumber: 'OPS-2026-0001' };
    const open = {
      ...published,
      incidentSnapshots: [snapshot(1, 'Checkout is failing')],
      continuity: { passed: 4, total: 5, gaps: [gap] },
      takeoverIncidents: [{ id: 'i-1', incidentNumber: 'OPS-2026-0001' }],
    };
    const api = mockApi({ 'GET /handoffs/h-1': open, 'POST /handoffs/h-1/acknowledge': acknowledged });
    renderRoutes(routes, { path: '/handoffs/h-1/acknowledge', user: daniel });
    expect(await screen.findByText(/There is no recommended next action/)).toBeVisible();

    const takeover = screen.getByRole('checkbox', { name: /Assign 1 open incident to me/ });
    expect(takeover).toBeChecked();
    await userEvent.click(takeover);
    await userEvent.click(screen.getByLabelText('I have reviewed OPS-2026-0001'));
    await userEvent.click(screen.getByRole('button', { name: 'Acknowledge handoff' }));
    expect(api.post).toHaveBeenCalledWith('/handoffs/h-1/acknowledge', { note: '', takeOver: false });
  });

  it('sends anyone who cannot acknowledge to the read-only page', async () => {
    mockApi({ 'GET /handoffs/h-1': { ...published, permissions: noPermissions } });
    const { router } = renderRoutes(routes, { path: '/handoffs/h-1/acknowledge', user: maya });
    await waitFor(() => expect(router.state.location.pathname).toBe('/handoffs/h-1'));
  });
});

describe('copying as text', () => {
  it('writes what the next engineer needs and leaves out empty sections', () => {
    const text = handoffToText(
      { ...published, incidentSnapshots: [snapshot(1, 'Checkout is failing', { investigationContext: 'Line one.\nLine two.' })] },
      'https://ops.test/handoffs/h-1',
    );
    expect(text).toContain('Maya Chen to Daniel Okafor');
    expect(text).toContain('• OPS-2026-0001 Checkout is failing');
    expect(text).toContain('So far: Line one. Line two.');
    expect(text).toContain('Do next: Restart them.');
    expect(text).toContain('• Restart workers (Daniel Okafor, pending)');
    expect(text).not.toContain('Blockers');
    expect(text.endsWith('https://ops.test/handoffs/h-1')).toBe(true);
  });
});

describe('incoming handoffs', () => {
  it('separates what needs action from history', async () => {
    mockApi({ 'GET /handoffs': (filters) => page(filters.status === 'PUBLISHED' ? [published] : []) });
    renderRoutes(routes, { path: '/handoffs/incoming', user: daniel });
    expect(await screen.findByRole('link', { name: 'Review and acknowledge' })).toHaveAttribute(
      'href',
      '/handoffs/h-1/acknowledge',
    );
    expect(await screen.findByText('No history yet')).toBeVisible();
  });

  it('says so when nothing is waiting', async () => {
    mockApi({ 'GET /handoffs': page([]) });
    renderRoutes(routes, { path: '/handoffs/incoming', user: daniel });
    expect(await screen.findByText('Nothing is waiting for you')).toBeVisible();
  });
});
