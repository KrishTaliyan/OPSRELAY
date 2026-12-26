import { beforeEach, describe, expect, it } from 'vitest';
import { Handoff } from '../src/models/Handoff.js';
import {
  HOUR,
  MISSING_ID,
  advanceTo,
  as,
  createUser,
  createWorld,
  handoffBody,
  reportIncident,
  useDatabase,
} from './support/harness.js';

useDatabase();

let world;
let incidents;

beforeEach(async () => {
  world = await createWorld();
  incidents = [
    await reportIncident(world.engineer, world.service, { title: 'Checkout is failing', assigneeId: world.engineer.id }),
    await reportIncident(world.engineer, world.service, { title: 'Emails are delayed', severity: 'LOW' }),
  ];
});

async function draft(overrides, user = world.engineer) {
  const response = await as(user).post('/handoffs', handoffBody(world.incoming, incidents, overrides));
  if (response.status !== 201) throw new Error(JSON.stringify(response.body));
  return response.body.data;
}

async function published(overrides) {
  const { id } = await draft(overrides);
  return (await as(world.engineer).post(`/handoffs/${id}/publish`)).body.data;
}

async function acknowledged(overrides) {
  const { id } = await published(overrides);
  return (await as(world.incoming).post(`/handoffs/${id}/acknowledge`, { note: 'Got it' })).body.data;
}

const withActions = (...owners) => ({
  actionItems: owners.map((owner, index) => ({ description: `Follow-up ${index + 1}`, ownerId: owner.id })),
});

describe('drafting', () => {
  it('creates a draft for the signed-in engineer with snapshots built by the server', async () => {
    await as(world.engineer).post(`/incidents/${incidents[0].id}/comments`, {
      content: 'Older finding',
      type: 'INVESTIGATION',
    });
    await as(world.engineer).post(`/incidents/${incidents[0].id}/comments`, {
      content: 'Newest finding',
      type: 'INVESTIGATION',
    });
    await as(world.engineer).post(`/incidents/${incidents[0].id}/comments`, { content: 'Just a comment' });

    const handoff = await draft(withActions(world.incoming));
    expect(handoff).toMatchObject({ status: 'DRAFT', outgoingEngineer: { id: world.engineer.id } });
    expect(handoff.incidentSnapshots[0]).toMatchObject({
      incidentNumber: incidents[0].incidentNumber,
      title: 'Checkout is failing',
      severity: 'HIGH',
      status: 'OPEN',
      serviceName: world.service.name,
      assigneeName: world.engineer.name,
      latestNote: { content: 'Newest finding', authorName: world.engineer.name },
      investigationContext: 'Ruled out the processor.',
      blocker: 'Waiting for approval.',
      nextAction: 'Restart the workers.',
    });
    expect(handoff.incidentSnapshots[1].latestNote).toBeNull();
    expect(handoff.events.map((event) => event.type).sort()).toEqual(['ACTION_ITEM_CREATED', 'DRAFTED']);
  });

  it('rejects incident facts supplied by the client', async () => {
    const body = handoffBody(world.incoming, incidents);
    body.incidents[0].severity = 'LOW';
    expect((await as(world.engineer).post('/handoffs', body)).status).toBe(400);
  });

  it('validates people, shift times and incidents', async () => {
    const { engineer, incoming, viewer } = world;
    const inactive = await createUser('ENGINEER', { isActive: false });
    const post = async (overrides) => {
      const response = await as(engineer).post('/handoffs', handoffBody(incoming, incidents, overrides));
      return [response.status, response.body.error?.code];
    };
    const now = Date.now();
    const iso = (offset) => new Date(now + offset).toISOString();

    expect(await post({ incomingEngineerId: engineer.id })).toEqual([400, 'SAME_ENGINEER']);
    expect(await post({ incomingEngineerId: viewer.id })).toEqual([400, 'INVALID_REFERENCE']);
    expect(await post({ incomingEngineerId: inactive.id })).toEqual([400, 'INVALID_REFERENCE']);
    expect(await post({ shiftStartAt: iso(0), shiftEndAt: iso(-HOUR) })).toEqual([400, 'VALIDATION_ERROR']);
    expect(await post({ shiftStartAt: iso(0), shiftEndAt: iso(0) })).toEqual([400, 'VALIDATION_ERROR']);
    expect(await post({ incidents: [{ incidentId: MISSING_ID }] })).toEqual([400, 'INVALID_REFERENCE']);
    expect(await post(withActions(viewer))).toEqual([400, 'INVALID_REFERENCE']);
    await advanceTo(engineer, incidents[0].id, 'RESOLVED');
    expect(await post({})).toEqual([409, 'INCIDENT_RESOLVED']);
    expect(await Handoff.countDocuments()).toBe(0);
  });

  it('lets only administrators prepare a handoff for someone else', async () => {
    const { admin, engineer, incoming } = world;
    const thirdEngineer = await createUser();
    const body = handoffBody(incoming, incidents, { outgoingEngineerId: engineer.id });
    expect((await as(thirdEngineer).post('/handoffs', body)).status).toBe(403);
    const byAdmin = await as(admin).post('/handoffs', body);
    expect(byAdmin.body.data).toMatchObject({ outgoingEngineer: { id: engineer.id }, createdBy: { id: admin.id } });
  });

  it('hides drafts from everyone except the author and administrators', async () => {
    const { id } = await draft();
    const status = async (user) => (await as(user).get(`/handoffs/${id}`)).status;
    expect(await status(world.engineer)).toBe(200);
    expect(await status(world.admin)).toBe(200);
    expect(await status(world.incoming)).toBe(404);
    expect(await status(world.viewer)).toBe(404);
    expect((await as(world.viewer).get('/handoffs')).body.data.items).toHaveLength(0);
  });

  it('edits a draft without losing the history of existing action items', async () => {
    const original = await draft(withActions(world.incoming));
    const [item] = original.actionItems;
    const { body } = await as(world.engineer).patch(`/handoffs/${original.id}`, {
      summary: 'Updated summary',
      actionItems: [
        { id: item.id, description: 'Reworded', ownerId: world.incoming.id },
        { description: 'Brand new', ownerId: world.engineer.id },
      ],
    });
    expect(body.data.summary).toBe('Updated summary');
    expect(body.data.actionItems[0]).toMatchObject({ id: item.id, createdAt: item.createdAt, description: 'Reworded' });
    expect(body.data.events.filter((event) => event.type === 'ACTION_ITEM_CREATED')).toHaveLength(2);
  });

  it('deletes drafts but never published handoffs', async () => {
    const { id } = await draft();
    expect((await as(world.engineer).delete(`/handoffs/${id}`)).status).toBe(200);
    const live = await published();
    expect((await as(world.admin).delete(`/handoffs/${live.id}`)).status).toBe(409);
  });

  it('refuses every write from viewers', async () => {
    const { id } = await published();
    const viewer = as(world.viewer);
    const responses = await Promise.all([
      viewer.post('/handoffs', handoffBody(world.incoming, incidents)),
      viewer.patch(`/handoffs/${id}`, { summary: 'x' }),
      viewer.post(`/handoffs/${id}/acknowledge`, {}),
      viewer.post(`/handoffs/${id}/complete`, {}),
    ]);
    expect(responses.map((response) => response.status)).toEqual([403, 403, 403, 403]);
    expect((await viewer.get(`/handoffs/${id}`)).status).toBe(200);
  });
});

describe('publishing', () => {
  it('publishes once', async () => {
    const handoff = await published();
    expect(handoff).toMatchObject({ status: 'PUBLISHED', publishedBy: { id: world.engineer.id } });
    expect(handoff.publishedAt).not.toBeNull();
    const again = await as(world.engineer).post(`/handoffs/${handoff.id}/publish`);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('INVALID_TRANSITION');
  });

  it('refuses an incomplete draft and lists what is missing', async () => {
    const { id } = await draft({ summary: '', incidents: [] });
    const response = await as(world.engineer).post(`/handoffs/${id}/publish`);
    expect(response.status).toBe(400);
    expect(response.body.error.details.map((detail) => detail.path)).toEqual(['summary', 'incidents']);
  });

  it('refuses if a selected incident was resolved after drafting', async () => {
    const { id } = await draft();
    await advanceTo(world.engineer, incidents[1].id, 'RESOLVED');
    const response = await as(world.engineer).post(`/handoffs/${id}/publish`);
    expect(response.status).toBe(409);
    expect(response.body.error.message).toContain(incidents[1].incidentNumber);
  });

  it('captures the state at publication, not at drafting', async () => {
    const { id } = await draft();
    await advanceTo(world.engineer, incidents[0].id, 'INVESTIGATING');
    const { body } = await as(world.engineer).post(`/handoffs/${id}/publish`);
    expect(body.data.incidentSnapshots[0].status).toBe('INVESTIGATING');
  });

  it('falls back to the latest investigation note when no context was written', async () => {
    await as(world.engineer).post(`/incidents/${incidents[0].id}/comments`, {
      content: 'Workers are stuck.',
      type: 'INVESTIGATION',
    });
    const handoff = await published({ incidents: [{ incidentId: incidents[0].id }] });
    expect(handoff.incidentSnapshots[0].investigationContext).toBe('Workers are stuck.');
  });
});

describe('historical snapshot', () => {
  it('stays identical after the incident, service and people change', async () => {
    const handoff = await published();
    const frozen = (await Handoff.findById(handoff.id).lean()).incidentSnapshots;

    const { admin, engineer, incoming, service } = world;
    await as(admin).patch(`/incidents/${incidents[0].id}`, {
      title: 'A completely different title',
      severity: 'CRITICAL',
      assigneeId: incoming.id,
    });
    await as(admin).patch(`/services/${service.id}`, { name: 'Renamed service' });
    await as(admin).patch(`/users/${engineer.id}`, { name: 'Renamed Engineer' });
    await advanceTo(engineer, incidents[0].id, 'RESOLVED');

    expect((await Handoff.findById(handoff.id).lean()).incidentSnapshots).toEqual(frozen);
    const [snapshot] = (await as(incoming).get(`/handoffs/${handoff.id}`)).body.data.incidentSnapshots;
    expect(snapshot).toMatchObject({
      title: 'Checkout is failing',
      severity: 'HIGH',
      status: 'OPEN',
      serviceName: service.name,
      assigneeName: 'Outgoing Engineer',
      // Live values are reported separately.
      current: { severity: 'CRITICAL', status: 'RESOLVED', assigneeName: 'Incoming Engineer' },
    });
  });

  it('cannot be edited after publication, even by an administrator', async () => {
    const { id } = await published();
    for (const user of [world.engineer, world.admin]) {
      const response = await as(user).patch(`/handoffs/${id}`, { summary: 'Rewritten history', incidents: [] });
      expect(response.status).toBe(409);
    }
    expect((await Handoff.findById(id)).summary).toBe('One open payment problem.');
  });
});

describe('acknowledging', () => {
  it('records who accepted, when, and their note', async () => {
    const handoff = await acknowledged();
    expect(handoff).toMatchObject({
      status: 'ACKNOWLEDGED',
      acknowledgedBy: { id: world.incoming.id },
      acknowledgementNote: 'Got it',
    });
    expect(handoff.acknowledgedAt).not.toBeNull();
    expect(handoff.events[0]).toMatchObject({ type: 'ACKNOWLEDGED', actor: { id: world.incoming.id } });
  });

  it('refuses unrelated engineers, the outgoing engineer and drafts', async () => {
    const unrelated = await createUser();
    const { id } = await published();
    expect((await as(unrelated).post(`/handoffs/${id}/acknowledge`, {})).status).toBe(403);
    expect((await as(world.engineer).post(`/handoffs/${id}/acknowledge`, {})).status).toBe(403);
    const unpublished = await draft();
    expect((await as(world.admin).post(`/handoffs/${unpublished.id}/acknowledge`, {})).status).toBe(409);
    expect((await Handoff.findById(id)).status).toBe('PUBLISHED');
  });

  it('allows an administrator, unless they are the outgoing engineer', async () => {
    const { admin, incoming } = world;
    const { id } = await published();
    expect((await as(admin).post(`/handoffs/${id}/acknowledge`, {})).status).toBe(200);

    const own = (await as(admin).post('/handoffs', handoffBody(incoming, incidents))).body.data;
    await as(admin).post(`/handoffs/${own.id}/publish`);
    expect((await as(admin).post(`/handoffs/${own.id}/acknowledge`, {})).status).toBe(403);
  });

  it('succeeds exactly once, even with simultaneous requests', async () => {
    const { id } = await published();
    const send = () => as(world.incoming).post(`/handoffs/${id}/acknowledge`, {});
    const responses = await Promise.all([send(), send(), send()]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409, 409]);
    expect((await send()).body.error.code).toBe('ALREADY_ACKNOWLEDGED');
    const { events } = await Handoff.findById(id);
    expect(events.filter((event) => event.type === 'ACKNOWLEDGED')).toHaveLength(1);
  });
});

describe('action items', () => {
  const setStatus = (user, handoff, item, status) =>
    as(user).patch(`/handoffs/${handoff.id}/action-items/${item.id}`, { status });

  it('lets the owner and incoming engineer update items, and records the change', async () => {
    const owner = await createUser();
    const handoff = await acknowledged(withActions(owner, owner));
    const [first, second] = handoff.actionItems;

    const byOwner = await setStatus(owner, handoff, first, 'COMPLETED');
    expect(byOwner.body.data.actionItems[0].completedAt).not.toBeNull();
    expect(byOwner.body.data.events[0]).toMatchObject({ type: 'ACTION_ITEM_UPDATED', actor: { id: owner.id } });
    const byIncoming = await setStatus(world.incoming, handoff, second, 'IN_PROGRESS');
    expect(byIncoming.body.data.actionItems[1].status).toBe('IN_PROGRESS');
    const reopened = await setStatus(owner, handoff, first, 'PENDING');
    expect(reopened.body.data.actionItems[0].completedAt).toBeNull();
  });

  it('refuses unrelated users, items from another handoff, and early updates', async () => {
    const unrelated = await createUser();
    const handoff = await acknowledged(withActions(world.incoming));
    const other = await acknowledged(withActions(world.incoming));
    expect((await setStatus(unrelated, handoff, handoff.actionItems[0], 'COMPLETED')).status).toBe(403);
    expect((await setStatus(world.engineer, handoff, handoff.actionItems[0], 'COMPLETED')).status).toBe(403);
    expect((await setStatus(world.viewer, handoff, handoff.actionItems[0], 'COMPLETED')).status).toBe(403);
    expect((await setStatus(world.incoming, handoff, other.actionItems[0], 'COMPLETED')).status).toBe(404);

    const waiting = await published(withActions(world.incoming));
    expect((await setStatus(world.incoming, waiting, waiting.actionItems[0], 'COMPLETED')).status).toBe(409);
  });
});

describe('completing', () => {
  const complete = (user, id, body = {}) => as(user).post(`/handoffs/${id}/complete`, body);

  it('requires every action item to be done', async () => {
    const handoff = await acknowledged(withActions(world.incoming));
    const blocked = await complete(world.incoming, handoff.id);
    expect(blocked.body.error.code).toBe('ACTIONS_OUTSTANDING');

    await as(world.incoming).patch(`/handoffs/${handoff.id}/action-items/${handoff.actionItems[0].id}`, {
      status: 'COMPLETED',
    });
    const done = await complete(world.incoming, handoff.id);
    expect(done.body.data).toMatchObject({ status: 'COMPLETED', completedBy: { id: world.incoming.id } });
    expect((await complete(world.incoming, handoff.id)).status).toBe(409);
  });

  it('lets an administrator close it with a recorded reason', async () => {
    const handoff = await acknowledged(withActions(world.incoming));
    expect((await complete(world.admin, handoff.id)).body.error.code).toBe('REASON_REQUIRED');
    const reason = 'Work moved to the platform backlog.';
    expect((await complete(world.admin, handoff.id, { reason })).body.data).toMatchObject({
      status: 'COMPLETED',
      completionReason: reason,
    });
  });

  it('refuses unacknowledged handoffs and unrelated engineers', async () => {
    const waiting = await published();
    expect((await complete(world.incoming, waiting.id)).status).toBe(409);
    const handoff = await acknowledged();
    expect((await complete(world.engineer, handoff.id)).status).toBe(403);
  });
});

describe('listing', () => {
  it('filters by box, status, engineer, date and search', async () => {
    const handoff = await acknowledged(withActions(world.incoming, world.engineer));
    await draft({ title: 'Private draft' });
    const count = async (user, query) => (await as(user).get(`/handoffs?${query}`)).body.data.items.length;

    expect(await count(world.engineer, '')).toBe(2);
    expect(await count(world.incoming, 'box=incoming')).toBe(1);
    expect(await count(world.engineer, 'box=incoming')).toBe(0);
    expect(await count(world.engineer, 'status=DRAFT')).toBe(1);
    expect(await count(world.viewer, `engineerId=${world.incoming.id}`)).toBe(1);
    expect(await count(world.viewer, `search=${incidents[0].incidentNumber}`)).toBe(1);
    expect(await count(world.viewer, `from=${new Date(Date.now() + HOUR).toISOString()}`)).toBe(0);

    const [row] = (await as(world.viewer).get('/handoffs')).body.data.items;
    expect(row).toMatchObject({ id: handoff.id, incidentCount: 2, actionItemCount: 2, openActionItemCount: 2 });
  });
});
