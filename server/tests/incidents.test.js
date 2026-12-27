import { describe, expect, it } from 'vitest';
import { Incident } from '../src/models/Incident.js';
import { IncidentActivity } from '../src/models/IncidentActivity.js';
import {
  HOUR,
  MISSING_ID,
  advanceTo,
  as,
  createService,
  createUser,
  createWorld,
  incidentBody,
  reportIncident,
  useDatabase,
} from './support/harness.js';

useDatabase();

const activityTypes = async (user, id) =>
  (await as(user).get(`/incidents/${id}/activities`)).body.data.items.map((item) => item.type);

describe('creating incidents', () => {
  it('stores the incident with a readable number, the reporter and an SLA snapshot', async () => {
    const { engineer, service } = await createWorld();
    const incident = await reportIncident(engineer, service, { severity: 'CRITICAL', tags: ['API', 'api'] });

    expect(incident.incidentNumber).toMatch(/^OPS-\d{4}-0001$/);
    expect(incident).toMatchObject({ status: 'OPEN', reporter: { id: engineer.id }, tags: ['api'], resolvedAt: null });
    expect(incident.sla).toMatchObject({ state: 'ON_TRACK', targetMinutes: 30 });
    expect(new Date(incident.sla.deadlineAt) - new Date(incident.createdAt)).toBe(30 * 60 * 1000);

    const fetched = await as(engineer).get(`/incidents/${incident.id}`);
    expect(fetched.body.data.title).toBe(incident.title);
    expect(await activityTypes(engineer, incident.id)).toEqual(['CREATED']);
  });

  it('gives concurrent incidents unique, consecutive numbers', async () => {
    const { engineer, service } = await createWorld();
    const created = await Promise.all(Array.from({ length: 12 }, () => reportIncident(engineer, service)));
    const sequences = created.map((incident) => Number(incident.incidentNumber.split('-')[2])).sort((a, b) => a - b);
    expect(sequences).toEqual(Array.from({ length: 12 }, (_, index) => index + 1));
  });

  it('validates input and names the invalid fields', async () => {
    const { engineer, service } = await createWorld();
    const response = await as(engineer).post('/incidents', incidentBody(service, { title: ' ', severity: 'URGENT' }));
    expect(response.status).toBe(400);
    expect(response.body.error.details.map((detail) => detail.path).sort()).toEqual(['severity', 'title']);
  });

  it('rejects a reporter, SLA or status supplied by the client', async () => {
    const { admin, engineer, service } = await createWorld();
    for (const extra of [{ reporterId: admin.id }, { slaTargetMinutes: 9999 }, { status: 'RESOLVED' }]) {
      expect((await as(engineer).post('/incidents', incidentBody(service, extra))).status).toBe(400);
    }
  });

  it('rejects missing or retired services and unsuitable assignees', async () => {
    const { admin, engineer, viewer, service } = await createWorld();
    const retired = await createService(admin, { isActive: false });
    const inactive = await createUser('ENGINEER', { isActive: false });
    const attempts = [
      incidentBody({ id: MISSING_ID }),
      incidentBody(retired),
      incidentBody(service, { assigneeId: viewer.id }),
      incidentBody(service, { assigneeId: inactive.id }),
    ];
    for (const body of attempts) {
      const response = await as(engineer).post('/incidents', body);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_REFERENCE');
    }
    expect(await Incident.countDocuments()).toBe(0);
  });
});

describe('permissions', () => {
  it('lets viewers read but not write', async () => {
    const { engineer, viewer, service } = await createWorld();
    const { id } = await reportIncident(engineer, service);

    expect((await as(viewer).get(`/incidents/${id}`)).status).toBe(200);
    const writes = await Promise.all([
      as(viewer).post('/incidents', incidentBody(service)),
      as(viewer).patch(`/incidents/${id}`, { title: 'Changed title' }),
      as(viewer).patch(`/incidents/${id}/status`, { status: 'ACKNOWLEDGED' }),
      as(viewer).post(`/incidents/${id}/comments`, { content: 'Hello' }),
    ]);
    expect(writes.map((response) => response.status)).toEqual([403, 403, 403, 403]);
  });

  it('lets engineers claim an incident, but not reassign one they have no part in', async () => {
    const { admin, engineer, incoming, service } = await createWorld();
    const { id } = await reportIncident(admin, service, { assigneeId: admin.id });

    const refused = await as(engineer).patch(`/incidents/${id}`, { assigneeId: incoming.id });
    expect(refused.status).toBe(403);
    const claimed = await as(engineer).patch(`/incidents/${id}`, { assigneeId: engineer.id });
    expect(claimed.body.data.assignee.id).toBe(engineer.id);
    const passedOn = await as(engineer).patch(`/incidents/${id}`, { assigneeId: incoming.id });
    expect(passedOn.body.data.assignee.id).toBe(incoming.id);
  });

  it('reserves the service and environment for administrators', async () => {
    const { admin, engineer, service } = await createWorld();
    const { id } = await reportIncident(engineer, service);
    expect((await as(engineer).patch(`/incidents/${id}`, { environment: 'STAGING' })).status).toBe(403);
    expect((await as(admin).patch(`/incidents/${id}`, { environment: 'STAGING' })).status).toBe(200);
  });
});

describe('lifecycle', () => {
  it('moves through every status in order and stamps the timestamps', async () => {
    const { engineer, service } = await createWorld();
    const { id } = await reportIncident(engineer, service);
    await advanceTo(engineer, id, 'MONITORING');

    const monitoring = (await as(engineer).get(`/incidents/${id}`)).body.data;
    expect(monitoring.acknowledgedAt).not.toBeNull();
    expect(monitoring.resolvedAt).toBeNull();

    const resolved = await as(engineer).patch(`/incidents/${id}/status`, { status: 'RESOLVED', note: 'Fixed' });
    expect(resolved.body.data.resolvedAt).not.toBeNull();
    expect(resolved.body.data.sla).toMatchObject({ state: 'MET', isResolved: true });
    expect(await activityTypes(engineer, id)).toEqual([
      'RESOLVED',
      'STATUS_CHANGED',
      'STATUS_CHANGED',
      'ACKNOWLEDGED',
      'CREATED',
    ]);
  });

  it('rejects skipping, repeating or reversing a step', async () => {
    const { engineer, service } = await createWorld();
    const { id } = await reportIncident(engineer, service);
    const attempt = (status) => as(engineer).patch(`/incidents/${id}/status`, { status });

    expect((await attempt('RESOLVED')).body.error.code).toBe('INVALID_TRANSITION');
    expect((await attempt('OPEN')).status).toBe(409);
    await attempt('ACKNOWLEDGED');
    expect((await attempt('OPEN')).status).toBe(409);
    expect((await Incident.findById(id)).status).toBe('ACKNOWLEDGED');
  });

  it('accepts only one of two simultaneous transitions', async () => {
    const { engineer, incoming, service } = await createWorld();
    const { id } = await reportIncident(engineer, service);
    const responses = await Promise.all(
      [engineer, incoming].map((user) => as(user).patch(`/incidents/${id}/status`, { status: 'ACKNOWLEDGED' })),
    );
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(await IncidentActivity.countDocuments({ incidentId: id, type: 'ACKNOWLEDGED' })).toBe(1);
  });

  it('allows only administrators to correct a status, with a reason, and records it', async () => {
    const { admin, engineer, service } = await createWorld();
    const { id } = await reportIncident(engineer, service);
    await advanceTo(engineer, id, 'RESOLVED');
    const correction = { status: 'INVESTIGATING', correction: true, reason: 'The problem came back overnight.' };

    expect((await as(engineer).patch(`/incidents/${id}/status`, correction)).status).toBe(403);
    expect((await as(admin).patch(`/incidents/${id}/status`, { ...correction, reason: 'no' })).status).toBe(400);
    const reopened = await as(admin).patch(`/incidents/${id}/status`, correction);
    expect(reopened.body.data).toMatchObject({ status: 'INVESTIGATING', resolvedAt: null });
    expect((await activityTypes(admin, id))[0]).toBe('STATUS_CORRECTED');
  });

  it('keeps the original SLA when severity changes', async () => {
    const { engineer, service } = await createWorld();
    const before = await reportIncident(engineer, service, { severity: 'LOW' });
    const { body } = await as(engineer).patch(`/incidents/${before.id}`, { severity: 'CRITICAL' });
    expect(body.data.severity).toBe('CRITICAL');
    expect(body.data.sla.deadlineAt).toBe(before.sla.deadlineAt);
    expect(await activityTypes(engineer, before.id)).toEqual(['SEVERITY_CHANGED', 'CREATED']);
  });

  it('makes resolved incidents read-only', async () => {
    const { engineer, service } = await createWorld();
    const { id } = await reportIncident(engineer, service);
    await advanceTo(engineer, id, 'RESOLVED');
    expect((await as(engineer).patch(`/incidents/${id}`, { title: 'New title' })).status).toBe(409);
  });
});

describe('comments and audit trail', () => {
  it('records the signed-in author and an activity', async () => {
    const { admin, engineer, service } = await createWorld();
    const { id } = await reportIncident(engineer, service);
    const forged = await as(engineer).post(`/incidents/${id}/comments`, { content: 'Hi', authorId: admin.id });
    expect(forged.status).toBe(400);

    const created = await as(engineer).post(`/incidents/${id}/comments`, {
      content: 'The queue is blocked.',
      type: 'INVESTIGATION',
    });
    expect(created.status).toBe(201);
    expect(created.body.data.author.id).toBe(engineer.id);
    expect((await as(engineer).get(`/incidents/${id}/comments`)).body.data.items).toHaveLength(1);
    expect((await activityTypes(engineer, id))[0]).toBe('INVESTIGATION_NOTE_ADDED');
  });

  it('refuses to rewrite the audit trail', async () => {
    const { engineer, service } = await createWorld();
    await reportIncident(engineer, service);
    await expect(IncidentActivity.updateMany({}, { message: 'x' })).rejects.toThrow(/append-only/);
    await expect(IncidentActivity.deleteMany({})).rejects.toThrow(/append-only/);
  });
});

describe('listing', () => {
  it('searches, filters, sorts by urgency and paginates', async () => {
    const { engineer, service } = await createWorld();
    for (const severity of ['LOW', 'CRITICAL', 'MEDIUM', 'HIGH']) {
      await reportIncident(engineer, service, { severity, title: `${severity} problem (50%)` });
    }
    const list = async (query) => (await as(engineer).get(`/incidents?${query}`)).body.data;

    const sorted = await list('sortBy=severity&sortOrder=desc');
    expect(sorted.items.map((item) => item.severity)).toEqual(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']);
    const page = await list('sortBy=severity&limit=3&page=2');
    expect(page.items.map((item) => item.severity)).toEqual(['LOW']);
    expect(page.pagination).toEqual({ page: 2, limit: 3, total: 4, totalPages: 2 });
    // The search text contains regular expression characters, which must be taken literally.
    expect((await list('search=critical%20problem%20(50%25)')).items).toHaveLength(1);
    expect((await list('search=.*')).items).toHaveLength(0);
    expect((await list(`severity=HIGH&serviceId=${service.id}&assigneeId=unassigned`)).items).toHaveLength(1);
  });

  it('filters by SLA state with the same rules used to display it', async () => {
    const { engineer, service } = await createWorld();
    const onTrack = await reportIncident(engineer, service);
    const atRisk = await reportIncident(engineer, service);
    const breached = await reportIncident(engineer, service);
    const met = await reportIncident(engineer, service);
    await advanceTo(engineer, met.id, 'RESOLVED');
    const moveDeadline = (incident, ms) =>
      Incident.collection.updateOne(
        { incidentNumber: incident.incidentNumber },
        { $set: { slaDeadlineAt: new Date(Date.now() + ms) } },
      );
    await moveDeadline(atRisk, 0.2 * HOUR);
    await moveDeadline(breached, -HOUR);

    const expected = { ON_TRACK: onTrack, AT_RISK: atRisk, BREACHED: breached, MET: met };
    for (const [state, incident] of Object.entries(expected)) {
      const { items } = (await as(engineer).get(`/incidents?sla=${state}`)).body.data;
      expect(items.map((item) => [item.id, item.sla.state])).toEqual([[incident.id, state]]);
    }
  });

  describe('as a CSV file', () => {
    const download = (user, query = '') => as(user).get(`/incidents/export?${query}`);
    const numbersIn = (csv) => csv.match(/OPS-\d{4}-\d{4}/g) ?? [];

    it('holds every match in the requested order, whatever the page', async () => {
      const { engineer, service } = await createWorld();
      const reported = {};
      for (const severity of ['LOW', 'CRITICAL', 'MEDIUM', 'HIGH']) {
        reported[severity] = await reportIncident(engineer, service, { severity, title: `${severity} problem` });
      }
      const inOrder = (...severities) => severities.map((severity) => reported[severity].incidentNumber);

      const all = await download(engineer, 'sortBy=severity&sortOrder=desc&page=2&limit=1');
      expect(all.status).toBe(200);
      expect(all.headers['content-type']).toBe('text/csv; charset=utf-8');
      expect(all.headers['content-disposition']).toBe('attachment; filename=incidents.csv');
      expect(numbersIn(all.text)).toEqual(inOrder('CRITICAL', 'HIGH', 'MEDIUM', 'LOW'));

      const filtered = await download(engineer, `severity=HIGH&serviceId=${service.id}&assigneeId=unassigned`);
      expect(numbersIn(filtered.text)).toEqual(inOrder('HIGH'));
      expect(numbersIn((await download(engineer, 'search=medium')).text)).toEqual(inOrder('MEDIUM'));
      expect(numbersIn((await download(engineer, 'status=RESOLVED')).text)).toEqual([]);
    });

    it('gives every role what the list shows, and nothing more', async () => {
      const { admin, engineer, viewer, service } = await createWorld();
      const incident = await reportIncident(engineer, service, { assigneeId: engineer.id });
      const time = (value) => value.slice(0, 19).replace('T', ' ');
      const expected = [
        '"ID","Title","Severity","Status","SLA","SLA deadline (UTC)","Service","Environment","Assignee","Created (UTC)","Updated (UTC)"',
        `"${incident.incidentNumber}","${incident.title}","High","Open","On track","${time(incident.sla.deadlineAt)}","${service.name}","Production","${engineer.name}","${time(incident.createdAt)}","${time(incident.updatedAt)}"`,
        '',
      ].join('\r\n');

      for (const user of [admin, engineer, viewer]) expect((await download(user)).text).toBe(expected);
      expect((await download(null)).status).toBe(401);
    });

    it('never lets a value start a spreadsheet formula', async () => {
      const { admin } = await createWorld();
      const service = await createService(admin, { name: '@SUM(A1)' });
      const assignee = await createUser('ENGINEER', { name: '+1 Engineer' });
      const titles = {
        '=HYPERLINK("https://evil.test")': '\'=HYPERLINK(""https://evil.test"")',
        '-2+3 workers': "'-2+3 workers",
        '\uFF1D1+1 full width': "'\uFF1D1+1 full width",
        'Split here;=1+1;done': "Split here;'=1+1;done",
        'Split here;"=1+1;done': 'Split here;\'""=1+1;done',
        'Split here\n =1+1': "Split here\n' =1+1",
        'Load is 5-10% up, a=b': 'Load is 5-10% up, a=b',
      };
      for (const title of Object.keys(titles)) {
        await reportIncident(admin, service, { title, assigneeId: assignee.id });
      }

      const { text } = await download(admin);
      for (const cell of Object.values(titles)) expect(text).toContain(`,"${cell}",`);
      expect(text).toContain(`,"'@SUM(A1)",`);
      expect(text).toContain(`,"'+1 Engineer",`);
    });

    it('refuses more incidents than a file can hold', async () => {
      const { engineer, service } = await createWorld();
      const { id } = await reportIncident(engineer, service);
      const { _id, incidentNumber, ...fields } = await Incident.findById(id).lean();
      const copies = Array.from({ length: 5000 }, (_, index) => ({ ...fields, incidentNumber: `COPY-${index}` }));
      await Incident.collection.insertMany(copies);

      const refused = await download(engineer);
      expect(refused.status).toBe(400);
      expect(refused.body.error.code).toBe('EXPORT_TOO_LARGE');

      await Incident.deleteOne({ _id });
      const largest = await download(engineer);
      expect(largest.text).not.toContain(incidentNumber);
      expect(largest.text.match(/COPY-/g)).toHaveLength(5000);
    });

    it('checks the filters like the list does', async () => {
      const { engineer } = await createWorld();
      expect((await download(engineer, 'severity=URGENT')).status).toBe(400);
      expect((await download(engineer, 'sortBy=passwordHash')).status).toBe(400);
    });
  });

  it('rejects unknown sort fields, invalid ids and missing records', async () => {
    const { engineer } = await createWorld();
    expect((await as(engineer).get('/incidents?sortBy=passwordHash')).status).toBe(400);
    expect((await as(engineer).get('/incidents?severity[$ne]=LOW')).body.data.items).toEqual([]);
    expect((await as(engineer).get('/incidents/not-an-id')).body.error.code).toBe('INVALID_ID');
    expect((await as(engineer).get(`/incidents/${MISSING_ID}`)).status).toBe(404);
  });
});
