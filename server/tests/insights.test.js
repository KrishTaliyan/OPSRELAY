import { beforeEach, describe, expect, it } from 'vitest';
import { Handoff } from '../src/models/Handoff.js';
import { Incident } from '../src/models/Incident.js';
import { median } from '../src/services/insights.service.js';
import { compareIncidents, keywords } from '../src/utils/similarity.js';
import { HOUR, MISSING_ID, advanceTo, as, createWorld, handoffBody, reportIncident, useDatabase } from './support/harness.js';

useDatabase();

let world;
beforeEach(async () => {
  world = await createWorld();
});

const DAY = 24 * HOUR;
const rewrite = (incident, fields) =>
  Incident.collection.updateOne({ incidentNumber: incident.incidentNumber }, { $set: fields });

/** An incident reported `daysAgo` that took `hours` to resolve. */
async function past(daysAgo, hours, { met = true, ...overrides } = {}) {
  const incident = await reportIncident(world.engineer, world.service, overrides);
  await advanceTo(world.engineer, incident.id, 'RESOLVED');
  const createdAt = new Date(Date.now() - daysAgo * DAY);
  const resolvedAt = new Date(createdAt.getTime() + hours * HOUR);
  await rewrite(incident, {
    createdAt,
    acknowledgedAt: new Date(createdAt.getTime() + HOUR / 2),
    resolvedAt,
    slaDeadlineAt: new Date(resolvedAt.getTime() + (met ? HOUR : -HOUR)),
  });
  return incident;
}

describe('similar incidents', () => {
  it('ignores common words, short words and plurals', () => {
    expect([...keywords('Checkout payments failing with 504 errors')]).toEqual(['checkout', 'payment']);
    expect([...keywords('Überlast im Zahlungssystem')]).toEqual(['überlast', 'zahlungssystem']);
  });

  it('needs more in common than the service, and explains the match', () => {
    const base = { title: 'Payment queue is growing', tags: ['queue'], serviceId: 'a' };
    expect(compareIncidents(base, { title: 'Unrelated', tags: [], serviceId: 'a' })).toBeNull();
    expect(compareIncidents(base, { title: 'Email queue blocked', tags: ['queue'], serviceId: 'b' }).reasons).toEqual([
      'tag “queue”',
      '“queue” in the title',
    ]);
  });

  it('returns past incidents with what fixed them, best match first', async () => {
    const { engineer, viewer, service } = world;
    const strong = await past(5, 2, { title: 'Payment queue blocked', tags: ['queue'] });
    const weak = await past(3, 1, { title: 'Slow payment pages', tags: [] });
    await past(2, 1, { title: 'Certificates expired', tags: [] });
    await as(engineer).post(`/incidents/${strong.id}/postmortem`, {
      status: 'COMPLETED',
      summary: 'A bad message blocked it.',
      impact: 'Delays.',
      rootCause: 'No limit on retries.',
      resolution: 'Removed the bad message.',
      lessonsLearned: 'Limit retries.',
    });
    await as(engineer).post(`/incidents/${weak.id}/comments`, { content: 'Cache was cold.', type: 'INVESTIGATION' });
    const open = await reportIncident(engineer, service, { title: 'Payments stuck in queue', tags: ['queue'] });
    await reportIncident(engineer, service, { title: 'Payment queue still open', tags: ['queue'] });

    const { items } = (await as(viewer).get(`/incidents/${open.id}/similar`)).body.data;
    expect(items.map((item) => item.id)).toEqual([strong.id, weak.id]);
    expect(items[0]).toMatchObject({
      timeToResolveMs: 2 * HOUR,
      fix: { source: 'POSTMORTEM', text: 'Removed the bad message.' },
    });
    expect(items[0].reasons).toContain('same service');
    expect(items[1].fix).toEqual({ source: 'INVESTIGATION_NOTE', text: 'Cache was cold.' });
    expect((await as(viewer).get(`/incidents/${MISSING_ID}/similar`)).status).toBe(404);
  });
});

describe('insights', () => {
  const read = async (query = '') => (await as(world.viewer).get(`/insights${query}`)).body.data;

  it('finds the middle value', () => {
    expect(median([])).toBeNull();
    expect(median([9, 1, 5])).toBe(5);
    expect(median([1, 2, 3, 100])).toBe(2.5);
  });

  it('compares a period with the one before it', async () => {
    await past(3, 2);
    await past(4, 4, { met: false });
    await past(40, 10);
    const data = await read();
    expect(data.current).toMatchObject({
      reported: 2,
      resolved: 2,
      medianAcknowledgeMs: HOUR / 2,
      medianResolveMs: 3 * HOUR,
      slaMetRatio: 0.5,
      handoffs: 0,
      continuityRatio: null,
    });
    expect(data.previous).toMatchObject({ reported: 1, medianResolveMs: 10 * HOUR, slaMetRatio: 1 });
    expect(data.services).toEqual([
      { id: world.service.id, name: world.service.name, reported: 2, resolved: 2, medianResolveMs: 3 * HOUR, slaMetRatio: 0.5 },
    ]);
    expect((await read('?days=90')).current.reported).toBe(3);
  });

  it('counts reports by weekday and time in the requested time zone', async () => {
    const incident = await reportIncident(world.engineer, world.service);
    // The most recent Monday at 20:00 UTC, which is already Tuesday in India.
    const monday = new Date();
    monday.setUTCHours(20, 0, 0, 0);
    do monday.setUTCDate(monday.getUTCDate() - 1);
    while (monday.getUTCDay() !== 1);
    await rewrite(incident, { createdAt: monday });
    expect((await read()).reportedByHour[0]).toEqual([0, 0, 0, 0, 0, 0, 1, 0]);
    expect((await read('?timezone=Asia/Kolkata')).reportedByHour[1]).toEqual([1, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('lists incidents that keep being handed over, and leaves out drafts', async () => {
    const { engineer, incoming } = world;
    const [stuck, once] = [await reportIncident(engineer, world.service), await reportIncident(engineer, world.service)];
    const draft = async (incidents) =>
      (await as(engineer).post('/handoffs', handoffBody(incoming, incidents))).body.data.id;
    for (const incidents of [[stuck, once], [stuck]]) await as(engineer).post(`/handoffs/${await draft(incidents)}/publish`);
    await draft([stuck, once]);
    const [first] = await Handoff.find({ status: 'PUBLISHED' }).lean();
    await as(incoming).post(`/handoffs/${first._id}/acknowledge`, {});

    const data = await read();
    expect(data.passedAround).toHaveLength(1);
    expect(data.passedAround[0]).toMatchObject({ id: stuck.id, handoffs: 2 });
    expect(data.current.handoffs).toBe(2);
    expect(data.current.medianAcceptMs).toBeGreaterThanOrEqual(0);
    // Two and one incidents without an assignee: 6 of 8 and 4 of 5 questions are answered.
    expect(data.current.continuityRatio).toBeCloseTo((6 + 4) / (8 + 5));
  });

  it('rejects other periods and needs a session', async () => {
    expect((await as(world.viewer).get('/insights?days=9999')).status).toBe(400);
    expect((await as(null).get('/insights')).status).toBe(401);
  });
});

describe('search', () => {
  const search = async (user, q) => (await as(user).get(`/search?q=${encodeURIComponent(q)}`)).body.data;

  it('finds records of every kind', async () => {
    const { engineer, incoming, service, viewer } = world;
    const incident = await reportIncident(engineer, service, { title: 'Zebra outage' });
    const { id } = (await as(engineer).post('/handoffs', handoffBody(incoming, [incident], { title: 'Zebra shift' }))).body.data;
    expect((await search(viewer, incident.incidentNumber)).incidents[0].id).toBe(incident.id);
    // A draft is private to the people who may see it anyway.
    expect((await search(viewer, 'zebra')).handoffs).toEqual([]);
    expect((await search(engineer, 'zebra')).handoffs[0].id).toBe(id);
    expect((await search(viewer, service.name)).services[0].id).toBe(service.id);
    expect((await search(viewer, 'Outgoing')).people[0].id).toBe(engineer.id);
  });

  it('never reveals email addresses to viewers, and treats the text literally', async () => {
    expect((await search(world.viewer, world.engineer.email)).people).toEqual([]);
    expect((await search(world.engineer, world.engineer.email)).people[0]).not.toHaveProperty('email');
    expect((await search(world.engineer, '.*')).people).toEqual([]);
    expect((await as(world.viewer).get('/search?q=a')).status).toBe(400);
  });

  it('refuses null characters, which the database cannot search for', async () => {
    for (const path of ['/incidents?search=%00', '/incidents/export?search=%00', '/search?q=zebra%00']) {
      const response = await as(world.viewer).get(path);
      expect(response.status).toBe(400);
      expect(response.body.error.details[0].message).toBe('Search text cannot contain null characters.');
    }
  });
});
