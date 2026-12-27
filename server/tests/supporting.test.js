import { describe, expect, it } from 'vitest';
import { Handoff } from '../src/models/Handoff.js';
import { Incident } from '../src/models/Incident.js';
import { IncidentActivity } from '../src/models/IncidentActivity.js';
import { Postmortem } from '../src/models/Postmortem.js';
import { User } from '../src/models/User.js';
import { assertSeedPassword, DEMO_PASSWORD, seedDatabase } from '../src/seed/seedDatabase.js';
import { lastDays } from '../src/services/dashboard.service.js';
import {
  MISSING_ID,
  advanceTo,
  as,
  createWorld,
  handoffBody,
  reportIncident,
  useDatabase,
} from './support/harness.js';

useDatabase();

const fullPostmortem = {
  status: 'COMPLETED',
  summary: 'Workers ran out of connections.',
  impact: 'Checkout failed for ten minutes.',
  rootCause: 'A connection leak.',
  resolution: 'Restarted the workers.',
  lessonsLearned: 'Alert on pool usage.',
};

describe('postmortems', () => {
  it('requires a resolved incident and allows only one', async () => {
    const { engineer, incoming, viewer, service } = await createWorld();
    const { id } = await reportIncident(engineer, service);
    const path = `/incidents/${id}/postmortem`;

    expect((await as(engineer).post(path, fullPostmortem)).body.error.code).toBe('INCIDENT_NOT_RESOLVED');
    await advanceTo(engineer, id, 'RESOLVED');
    expect((await as(engineer).get(path)).status).toBe(404);
    expect((await as(viewer).post(path, fullPostmortem)).status).toBe(403);

    const created = await as(engineer).post(path, {
      ...fullPostmortem,
      actionItems: [{ description: 'Add an alert', ownerId: incoming.id }],
    });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ author: { id: engineer.id }, actionItems: [{ status: 'PENDING' }] });
    expect((await as(incoming).post(path, fullPostmortem)).status).toBe(409);
    expect((await as(viewer).get(path)).status).toBe(200);
    expect((await as(viewer).get(`/incidents/${id}`)).body.data.postmortem.status).toBe('COMPLETED');
  });

  it('accepts only one of two simultaneous creates', async () => {
    const { engineer, service } = await createWorld();
    const { id } = await reportIncident(engineer, service);
    await advanceTo(engineer, id, 'RESOLVED');
    const send = () => as(engineer).post(`/incidents/${id}/postmortem`, fullPostmortem);
    const responses = await Promise.all([send(), send()]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(await Postmortem.countDocuments()).toBe(1);
  });

  it('validates follow-up actions and completeness', async () => {
    const { engineer, viewer, service } = await createWorld();
    const { id } = await reportIncident(engineer, service);
    await advanceTo(engineer, id, 'RESOLVED');
    const post = (body) => as(engineer).post(`/incidents/${id}/postmortem`, body);

    expect((await post({ ...fullPostmortem, actionItems: [{ description: '', ownerId: engineer.id }] })).status).toBe(400);
    expect((await post({ ...fullPostmortem, actionItems: [{ description: 'Do it', ownerId: viewer.id }] })).status).toBe(400);
    const incomplete = await post({ ...fullPostmortem, rootCause: '' });
    expect(incomplete.body.error.details).toEqual([{ path: 'rootCause', message: 'Root cause is required to complete.' }]);

    const saved = (await post({ summary: 'Only a summary so far.' })).body.data;
    expect(saved.status).toBe('DRAFT');
    const updated = await as(engineer).patch(`/postmortems/${saved.id}`, {
      ...fullPostmortem,
      actionItems: [{ description: 'Add an alert', ownerId: engineer.id, status: 'COMPLETED' }],
    });
    expect(updated.body.data.status).toBe('COMPLETED');
    expect(updated.body.data.actionItems[0].completedAt).not.toBeNull();
  });

  it('stays editable after a follow-up owner is deactivated', async () => {
    const { engineer, incoming, service } = await createWorld();
    const { id } = await reportIncident(engineer, service);
    await advanceTo(engineer, id, 'RESOLVED');
    const { data: saved } = (
      await as(engineer).post(`/incidents/${id}/postmortem`, {
        ...fullPostmortem,
        actionItems: [{ description: 'Add an alert', ownerId: incoming.id }],
      })
    ).body;
    await User.updateOne({ _id: incoming.id }, { isActive: false });

    const kept = { id: saved.actionItems[0].id, description: 'Add an alert', ownerId: incoming.id };
    const patch = (actionItems) =>
      as(engineer).patch(`/postmortems/${saved.id}`, { impact: 'Twelve minutes, not ten.', actionItems });
    const updated = await patch([kept]);
    expect(updated.status).toBe(200);
    expect(updated.body.data.impact).toBe('Twelve minutes, not ten.');

    // New work still needs someone who can do it.
    const added = await patch([kept, { description: 'Another task', ownerId: incoming.id }]);
    expect(added.body.error.code).toBe('INVALID_REFERENCE');
  });

  it('returns a completed postmortem to draft when its incident is reopened', async () => {
    const { admin, engineer, service } = await createWorld();
    const { id } = await reportIncident(engineer, service);
    await advanceTo(engineer, id, 'RESOLVED');
    await as(engineer).post(`/incidents/${id}/postmortem`, fullPostmortem);
    await as(admin).patch(`/incidents/${id}/status`, {
      status: 'INVESTIGATING',
      correction: true,
      reason: 'The problem came back.',
    });
    const { data } = (await as(engineer).get(`/incidents/${id}/postmortem`)).body;
    expect(data.status).toBe('DRAFT');
    const retry = await as(engineer).patch(`/postmortems/${data.id}`, { status: 'COMPLETED' });
    expect(retry.body.error.code).toBe('INCIDENT_NOT_RESOLVED');
  });
});

describe('team', () => {
  const member = { name: 'New Person', email: 'New@Test.local', password: 'a-long-password', role: 'ENGINEER' };

  it('lets administrators create members who can sign in', async () => {
    const { admin } = await createWorld();
    const created = await as(admin).post('/users', member);
    expect(created.status).toBe(201);
    expect(created.body.data.email).toBe('new@test.local');
    expect(JSON.stringify(created.body)).not.toContain('assword');
    const signIn = await as(null).post('/auth/login', { email: member.email, password: member.password });
    expect(signIn.status).toBe(200);
    expect((await as(admin).post('/users', member)).body.error.code).toBe('DUPLICATE');
  });

  it('stops others from creating accounts or changing roles, including their own', async () => {
    const { engineer, viewer } = await createWorld();
    expect((await as(engineer).post('/users', member)).status).toBe(403);
    expect((await as(engineer).patch(`/users/${engineer.id}`, { role: 'ADMIN' })).status).toBe(403);
    expect((await as(viewer).patch(`/users/${engineer.id}`, { isActive: false })).status).toBe(403);
    expect((await User.findById(engineer.id)).role).toBe('ENGINEER');
  });

  it('stops administrators from locking themselves out', async () => {
    const { admin, engineer } = await createWorld();
    expect((await as(admin).patch(`/users/${admin.id}`, { role: 'VIEWER' })).body.error.code).toBe('SELF_LOCKOUT');
    expect((await as(admin).patch(`/users/${admin.id}`, { isActive: false })).status).toBe(409);
    expect((await as(admin).patch(`/users/${admin.id}`, { name: 'Renamed Admin' })).status).toBe(200);
    expect((await as(admin).patch(`/users/${engineer.id}`, { role: 'VIEWER' })).body.data.role).toBe('VIEWER');
    // A role change applies to the existing session immediately.
    expect((await as(engineer).post('/incidents', {})).status).toBe(403);
  });

  it('hides email addresses from viewers and counts active incidents', async () => {
    const { engineer, viewer, service } = await createWorld();
    await reportIncident(engineer, service, { assigneeId: engineer.id });
    const find = async (user) =>
      (await as(user).get('/users')).body.data.items.find((item) => item.id === engineer.id);
    expect(await find(engineer)).toMatchObject({ email: engineer.email, activeIncidentCount: 1 });
    expect(await find(viewer)).not.toHaveProperty('email');
  });
});

describe('runbooks', () => {
  it('lets administrators manage them and everyone read them', async () => {
    const { admin, engineer, viewer, service } = await createWorld();
    const steps = ['Do this'];
    const body = {
      title: 'Restart the workers',
      serviceId: service.id,
      description: 'How to restart workers safely.',
      symptoms: ['The queue is growing'],
      possibleCauses: steps,
      investigationSteps: steps,
      mitigationSteps: steps,
      verificationSteps: steps,
    };
    expect((await as(engineer).post('/runbooks', body)).status).toBe(403);
    expect((await as(admin).post('/runbooks', { ...body, serviceId: MISSING_ID })).status).toBe(400);
    const { id } = (await as(admin).post('/runbooks', body)).body.data;
    expect((await as(admin).patch(`/runbooks/${id}`, { title: 'Restart workers' })).body.data.title).toBe('Restart workers');
    expect((await as(viewer).get(`/runbooks?search=queue&serviceId=${service.id}`)).body.data.items).toHaveLength(1);

    const incident = await reportIncident(engineer, service);
    expect(incident.relatedRunbooks[0].id).toBe(id);
    expect((await as(viewer).get(`/runbooks/${id}`)).body.data.relatedIncidents[0].id).toBe(incident.id);
  });
});

describe('dashboard', () => {
  it('counts real records and scopes personal panels to the signed-in user', async () => {
    const { engineer, incoming, viewer, service } = await createWorld();
    const critical = await reportIncident(engineer, service, { severity: 'CRITICAL', assigneeId: engineer.id });
    const resolved = await reportIncident(engineer, service);
    await advanceTo(engineer, resolved.id, 'RESOLVED');
    await Incident.collection.updateOne(
      { incidentNumber: critical.incidentNumber },
      { $set: { slaDeadlineAt: new Date(Date.now() - 1000) } },
    );
    const body = handoffBody(incoming, [critical], {
      actionItems: [{ description: 'Check it', ownerId: incoming.id }],
    });
    const { id } = (await as(engineer).post('/handoffs', body)).body.data;
    await as(engineer).post(`/handoffs/${id}/publish`);

    const overview = async (user) => (await as(user).get('/dashboard/overview?days=7')).body.data;
    const mine = await overview(incoming);
    expect(mine.kpis).toEqual({
      activeIncidents: 1,
      unassignedIncidents: 0,
      criticalIncidents: 1,
      slaBreaches: 1,
      resolvedIncidents: 1,
      pendingHandoffs: 1,
      incomingUnacknowledged: 1,
      openActionItems: 1,
    });
    expect(mine.myActionItems[0].description).toBe('Check it');
    expect(mine.charts.trend).toHaveLength(7);
    expect(mine.charts.trend.at(-1)).toMatchObject({ created: 2, resolved: 1 });
    expect(mine.workload.map((row) => row.name).sort()).toEqual([incoming.name, engineer.name].sort());
    expect((await overview(viewer)).kpis.incomingUnacknowledged).toBe(0);
  });

  it('merges activity newest first and leaves out drafts', async () => {
    const { engineer, incoming, viewer, service } = await createWorld();
    const incident = await reportIncident(engineer, service);
    const { id } = (await as(engineer).post('/handoffs', handoffBody(incoming, [incident]))).body.data;
    const types = async () =>
      (await as(viewer).get('/dashboard/activity')).body.data.items.map((item) => item.type);
    expect(await types()).toEqual(['CREATED']);
    await as(engineer).post(`/handoffs/${id}/publish`);
    expect(await types()).toEqual(['PUBLISHED', 'DRAFTED', 'CREATED']);
  });

  it('lists calendar days in the requested time zone', () => {
    const now = new Date('2026-03-01T20:00:00Z');
    expect(lastDays(3, 'UTC', now)).toEqual(['2026-02-27', '2026-02-28', '2026-03-01']);
    expect(lastDays(1, 'Asia/Kolkata', now)).toEqual(['2026-03-02']);
  });
});

describe('seed', () => {
  it('is repeatable and internally consistent', async () => {
    const first = await seedDatabase({ password: DEMO_PASSWORD });
    expect(first).toEqual({ users: 4, services: 5, runbooks: 5, incidents: 11, handoffs: 2 });
    const activities = await IncidentActivity.countDocuments();
    const second = await seedDatabase({ password: DEMO_PASSWORD });
    expect(Object.values(second)).toEqual([0, 0, 0, 0, 0]);
    expect(await IncidentActivity.countDocuments()).toBe(activities);

    for (const incident of await Incident.find().lean()) {
      expect(Boolean(incident.resolvedAt)).toBe(incident.status === 'RESOLVED');
      expect(incident.slaDeadlineAt - incident.createdAt).toBe(incident.slaTargetMinutes * 60_000);
      expect(incident.updatedAt.getTime()).toBeLessThanOrEqual(Date.now());
    }
    for (const handoff of await Handoff.find().lean()) {
      for (const snapshot of handoff.incidentSnapshots) {
        expect(snapshot.status).not.toBe('RESOLVED');
        expect(snapshot.lastUpdatedAt.getTime()).toBeLessThanOrEqual(handoff.publishedAt.getTime());
      }
    }
    const signIn = await as(null).post('/auth/login', { email: 'engineer1@opsrelay.local', password: DEMO_PASSWORD });
    expect(signIn.status).toBe(200);
  });

  it('refuses default or weak passwords in production', () => {
    expect(() => assertSeedPassword(DEMO_PASSWORD, true)).toThrow(/Refusing/);
    expect(() => assertSeedPassword(undefined, false)).toThrow(/required/);
    expect(() => assertSeedPassword('shown-to-visitors', false, 'shown-to-visitors')).toThrow(/must differ/);
    expect(() => assertSeedPassword(DEMO_PASSWORD, false)).not.toThrow();
  });
});
