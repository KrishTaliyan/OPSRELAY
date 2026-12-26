import { beforeEach, describe, expect, it } from 'vitest';
import { Incident } from '../src/models/Incident.js';
import { compareIncidents, keywords } from '../src/utils/similarity.js';
import { HOUR, MISSING_ID, advanceTo, as, createWorld, reportIncident, useDatabase } from './support/harness.js';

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
