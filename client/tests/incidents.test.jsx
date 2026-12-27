import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { IncidentStatusBadge, SeverityBadge } from '../src/components/common/Badges.jsx';
import { SlaBadge } from '../src/components/common/Sla.jsx';
import { CreateIncidentPage, EditIncidentPage } from '../src/features/incidents/IncidentFormPages.jsx';
import { IncidentsPage } from '../src/features/incidents/IncidentsPage.jsx';
import { ApiError } from '../src/lib/apiClient.js';
import { daniel, maya, mockApi, page, renderRoutes, viewer } from './support/render.jsx';

const service = { id: 's-1', name: 'Payment Service', slug: 'payments', isActive: true };
const HOUR = 3_600_000;
const sla = (minutesLeft) => ({
  state: 'ON_TRACK',
  isResolved: false,
  targetMinutes: 100,
  deadlineAt: new Date(Date.now() + minutesLeft * 60_000 + 5000).toISOString(),
  remainingMs: minutesLeft * 60_000,
});
const incident = {
  id: 'i-1',
  incidentNumber: 'OPS-2026-0001',
  title: 'Checkout is failing',
  description: 'Payments time out for customers.',
  severity: 'CRITICAL',
  status: 'INVESTIGATING',
  environment: 'PRODUCTION',
  impactDescription: '',
  tags: ['checkout'],
  service,
  assignee: maya,
  reporter: daniel,
  sla: sla(50),
  createdAt: new Date(Date.now() - HOUR).toISOString(),
  updatedAt: new Date().toISOString(),
  permissions: { canEdit: true, canEditScope: false, canReassign: true },
};
const lookups = { 'GET /services': { items: [service] }, 'GET /users': { items: [maya, daniel, viewer] } };

describe('badges', () => {
  it('shows readable status, severity and SLA text, not only colour', () => {
    renderRoutes([
      {
        path: '/',
        element: (
          <>
            <IncidentStatusBadge value="INVESTIGATING" />
            <SeverityBadge severity="CRITICAL" />
            <SlaBadge sla={sla(50)} />
            <SlaBadge sla={sla(15)} />
            <SlaBadge sla={sla(-90)} />
          </>
        ),
      },
    ]);
    for (const text of ['Investigating', 'Critical', '50m left', '15m left', '1h 29m over']) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    // The label follows the clock, even if the server last answered "on track".
    expect(screen.getByText('At risk')).toBeInTheDocument();
    expect(screen.getByText('Breached')).toBeInTheDocument();
  });
});

describe('incident form', () => {
  const routes = [
    { path: '/incidents/new', element: <CreateIncidentPage /> },
    { path: '/incidents/:id/edit', element: <EditIncidentPage /> },
    { path: '/incidents/:id', element: <p>Incident details</p> },
  ];

  it('names every problem and sends nothing', async () => {
    const api = mockApi(lookups);
    renderRoutes(routes, { path: '/incidents/new', user: maya });
    await userEvent.click(await screen.findByRole('button', { name: 'Report incident' }));
    expect(await screen.findByText('Use at least 5 characters.')).toBeVisible();
    expect(screen.getByText('Choose the affected service.')).toBeVisible();
    expect(screen.getByText('Choose a severity.')).toBeVisible();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('submits clean values, never a reporter, and opens the new incident', async () => {
    const api = mockApi({ ...lookups, 'POST /incidents': incident });
    const { router } = renderRoutes(routes, { path: '/incidents/new', user: maya });
    await userEvent.type(await screen.findByLabelText(/Title/), 'Checkout is failing');
    await userEvent.type(screen.getByLabelText(/Description/), 'Payments time out for customers.');
    await userEvent.selectOptions(screen.getByLabelText(/Affected service/), service.id);
    await userEvent.selectOptions(screen.getByLabelText(/Severity/), 'CRITICAL');
    await userEvent.type(screen.getByLabelText('Tags'), 'API, api, Queue');
    // Viewers cannot own incidents.
    expect(within(screen.getByLabelText('Assignee')).queryByText(viewer.name)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Report incident' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/incidents/i-1'));
    expect(api.post).toHaveBeenCalledWith('/incidents', {
      title: 'Checkout is failing',
      description: 'Payments time out for customers.',
      serviceId: service.id,
      environment: 'PRODUCTION',
      severity: 'CRITICAL',
      assigneeId: null,
      impactDescription: '',
      tags: ['api', 'queue'],
    });
  });

  it('shows server-side field errors next to the field', async () => {
    mockApi({
      ...lookups,
      'GET /incidents/i-1': incident,
      'PATCH /incidents/i-1': new ApiError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Please check your input.',
        details: [{ path: 'title', message: 'That title is taken.' }],
      }),
    });
    renderRoutes(routes, { path: '/incidents/i-1/edit', user: maya });
    await userEvent.type(await screen.findByLabelText(/Title/), ' again');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('That title is taken.')).toBeVisible();
  });

  it('sends only what changed, with admin-only fields locked for engineers', async () => {
    const api = mockApi({ ...lookups, 'GET /incidents/i-1': incident, 'PATCH /incidents/i-1': incident });
    renderRoutes(routes, { path: '/incidents/i-1/edit', user: maya });
    expect(await screen.findByLabelText(/Affected service/)).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
    await userEvent.selectOptions(screen.getByLabelText(/Severity/), 'LOW');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/incidents/i-1', { severity: 'LOW' }));
  });
});

describe('incident list', () => {
  const routes = [{ path: '/incidents', element: <IncidentsPage /> }];

  it('goes from loading to results', async () => {
    mockApi({ ...lookups, 'GET /incidents': page([incident]) });
    renderRoutes(routes, { path: '/incidents', user: maya });
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'Incidents' });
    expect(within(table).getByRole('link', { name: /Checkout is failing/ })).toHaveAttribute('href', '/incidents/i-1');
  });

  it('explains an empty result and can reset the filters that caused it', async () => {
    const api = mockApi({ ...lookups, 'GET /incidents': page([]) });
    const { router } = renderRoutes(routes, { path: '/incidents?severity=LOW', user: viewer });
    expect(await screen.findByText('No incidents match these filters')).toBeVisible();
    expect(api.get).toHaveBeenCalledWith('/incidents', expect.objectContaining({ severity: 'LOW' }));
    await userEvent.click(screen.getAllByRole('button', { name: 'Reset filters' })[0]);
    expect(await screen.findByText('No incidents yet')).toBeVisible();
    expect(router.state.location.search).toBe('');
    // Viewers are not offered an action they cannot perform.
    expect(screen.queryByRole('link', { name: 'Report incident' })).not.toBeInTheDocument();
  });

  it('shows a recoverable error', async () => {
    let calls = 0;
    mockApi({
      ...lookups,
      'GET /incidents': () => {
        calls += 1;
        return calls === 1 ? new ApiError({ status: 500, code: 'X', message: 'Try later.' }) : page([incident]);
      },
    });
    renderRoutes(routes, { path: '/incidents', user: maya });
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('table', { name: 'Incidents' })).toBeInTheDocument();
  });

  describe('download', () => {
    const downloadButton = () => screen.getByRole('button', { name: 'Download CSV' });

    /** Records saved files. jsdom has no object URLs and cannot follow a download link. */
    function captureDownloads() {
      const files = [];
      let blob;
      URL.createObjectURL = (value) => {
        blob = value;
        return 'blob:incidents';
      };
      URL.revokeObjectURL = () => {};
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() {
        files.push({ name: this.download, blob });
      });
      return files;
    }

    const readText = (blob) =>
      new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(new TextDecoder('utf-8', { ignoreBOM: true }).decode(reader.result));
        reader.readAsArrayBuffer(blob);
      });

    it('saves everything that matches the current filters, for viewers too', async () => {
      const files = captureDownloads();
      const api = mockApi({
        ...lookups,
        'GET /incidents': page([incident]),
        'GET /incidents/export': '"ID","Title"\r\n"OPS-2026-0001","Café is failing"\r\n',
      });
      renderRoutes(routes, { path: '/incidents?severity=CRITICAL&search=fail&sortBy=title', user: viewer });
      expect(downloadButton()).toBeDisabled();
      await screen.findByRole('table', { name: 'Incidents' });
      await userEvent.click(downloadButton());

      await waitFor(() => expect(files).toHaveLength(1));
      expect(api.getText).toHaveBeenCalledWith(
        '/incidents/export',
        expect.objectContaining({ severity: 'CRITICAL', search: 'fail', sortBy: 'title', sortOrder: 'desc' }),
      );
      expect(files[0].name).toMatch(/^incidents-\d{4}-\d{2}-\d{2}\.csv$/);
      expect(await readText(files[0].blob)).toBe('\uFEFF"ID","Title"\r\n"OPS-2026-0001","Café is failing"\r\n');
    });

    it('is not offered when nothing matches', async () => {
      mockApi({ ...lookups, 'GET /incidents': page([]) });
      renderRoutes(routes, { path: '/incidents?severity=LOW', user: maya });
      expect(await screen.findByText('No incidents match these filters')).toBeVisible();
      expect(downloadButton()).toBeDisabled();
    });

    it('explains a refusal and saves nothing', async () => {
      const files = captureDownloads();
      const message = 'A download can hold at most 5000 incidents. Narrow the filters and try again.';
      mockApi({
        ...lookups,
        'GET /incidents': page([incident]),
        'GET /incidents/export': new ApiError({ status: 400, code: 'EXPORT_TOO_LARGE', message }),
      });
      renderRoutes(routes, { path: '/incidents', user: maya });
      await screen.findByRole('table', { name: 'Incidents' });
      await userEvent.click(downloadButton());
      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(downloadButton()).toBeEnabled();
      expect(files).toEqual([]);
    });
  });
});
