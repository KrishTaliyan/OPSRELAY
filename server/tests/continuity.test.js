import { beforeEach, describe, expect, it } from 'vitest';
import { Handoff } from '../src/models/Handoff.js';
import { MISSING_ID, advanceTo, as, createWorld, handoffBody, reportIncident, useDatabase } from './support/harness.js';

useDatabase();

let world;
beforeEach(async () => {
  world = await createWorld();
});

const mine = (overrides) =>
  reportIncident(world.engineer, world.service, { assigneeId: world.engineer.id, ...overrides });
const codes = (continuity) => continuity.gaps.map((gap) => gap.code);
const publish = async (incidents, overrides) => {
  const { id } = (await as(world.engineer).post('/handoffs', handoffBody(world.incoming, incidents, overrides))).body.data;
  return (await as(world.engineer).post(`/handoffs/${id}/publish`)).body.data;
};

describe('continuity check', () => {
  const check = (user, body) =>
    as(user).post('/handoffs/check', {
      outgoingEngineerId: world.engineer.id,
      hasSummary: true,
      incidents: [],
      ...body,
    });

  it('names every gap, including an incident left behind', async () => {
    const selected = await reportIncident(world.engineer, world.service);
    const forgotten = await mine({ title: 'Forgotten outage' });
    const { status, body } = await check(world.engineer, {
      hasSummary: false,
      incidents: [{ incidentId: selected.id, hasContext: false, hasNextAction: false }],
    });
    expect(status).toBe(200);
    expect(codes(body.data)).toEqual(['NO_SUMMARY', 'NO_CONTEXT', 'NO_NEXT_ACTION', 'NO_OWNER', 'LEFT_BEHIND']);
    expect(body.data).toMatchObject({ passed: 1, total: 6 });
    expect(body.data.gaps.at(-1).incidentNumber).toBe(forgotten.incidentNumber);
  });

  it('accepts an investigation note as context and ignores resolved work', async () => {
    const incident = await mine();
    const done = await mine({ title: 'Already fixed' });
    await advanceTo(world.engineer, done.id, 'RESOLVED');
    await as(world.engineer).post(`/incidents/${incident.id}/comments`, { content: 'Found it', type: 'INVESTIGATION' });
    const { data } = (
      await check(world.engineer, { incidents: [{ incidentId: incident.id, hasContext: false, hasNextAction: true }] })
    ).body;
    expect(data).toEqual({ passed: 5, total: 5, gaps: [] });
  });

  it('refuses viewers, unknown incidents and any actual text', async () => {
    expect((await check(world.viewer)).status).toBe(403);
    const item = { incidentId: MISSING_ID, hasContext: true, hasNextAction: true };
    expect((await check(world.engineer, { incidents: [item] })).body.error.code).toBe('INVALID_REFERENCE');
    expect((await check(world.engineer, { summary: 'text' })).status).toBe(400);
  });

  it('is live on a draft and frozen once published', async () => {
    const incident = await mine();
    const { id } = (await as(world.engineer).post('/handoffs', handoffBody(world.incoming, [incident]))).body.data;
    const read = async () => (await as(world.engineer).get(`/handoffs/${id}`)).body.data.continuity;
    expect((await read()).gaps).toEqual([]);

    await mine({ title: 'Arrived later' });
    expect(codes(await read())).toEqual(['LEFT_BEHIND']);
    await as(world.engineer).post(`/handoffs/${id}/publish`);
    await mine({ title: 'Arrived after publishing' });
    expect(await read()).toMatchObject({ passed: 5, total: 6, gaps: [{ code: 'LEFT_BEHIND' }] });
  });

  it('reads handoffs published before the check existed', async () => {
    const { id } = await publish([await mine()]);
    await Handoff.collection.updateMany({}, { $unset: { continuity: '' } });
    expect((await as(world.viewer).get(`/handoffs/${id}`)).body.data.continuity).toBeNull();
  });

  it('suggests only the unresolved incidents of the engineer', async () => {
    const incident = await mine();
    await reportIncident(world.engineer, world.service, { title: 'Not assigned' });
    const done = await mine({ title: 'Already fixed' });
    await advanceTo(world.engineer, done.id, 'RESOLVED');
    await as(world.engineer).post(`/incidents/${incident.id}/comments`, { content: 'Found it', type: 'INVESTIGATION' });
    const get = (user) => as(user).get(`/handoffs/suggested-incidents?outgoingEngineerId=${world.engineer.id}`);
    const { items } = (await get(world.engineer)).body.data;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ id: incident.id, latestNote: { content: 'Found it' } });
    expect((await get(world.viewer)).status).toBe(403);
  });
});
