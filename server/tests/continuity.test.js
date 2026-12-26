import { beforeEach, describe, expect, it } from 'vitest';
import { Handoff } from '../src/models/Handoff.js';
import { Incident } from '../src/models/Incident.js';
import { MISSING_ID, advanceTo, as, createUser, createWorld, handoffBody, reportIncident, useDatabase } from './support/harness.js';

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

describe('taking over incidents', () => {
  const accept = (user, id, body = { takeOver: true }) => as(user).post(`/handoffs/${id}/acknowledge`, body);
  const assigneeOf = async ({ id }) => String((await Incident.findById(id).lean()).assigneeId);

  it('moves open incidents to the incoming engineer and records it', async () => {
    const owned = await mine();
    const unassigned = await reportIncident(world.engineer, world.service);
    const handoff = await publish([unassigned, owned]);
    expect(handoff.takeoverIncidents.map((item) => item.id)).toEqual([unassigned.id, owned.id]);

    const { data } = (await accept(world.incoming, handoff.id, { takeOver: true, note: 'On it' })).body;
    expect(data.events[0].description).toBe('Accepted responsibility and took over 2 incidents: On it');
    expect(data.takeoverIncidents).toEqual([]);
    expect(await assigneeOf(owned)).toBe(world.incoming.id);
    expect(await assigneeOf(unassigned)).toBe(world.incoming.id);
    const [entry] = (await as(world.viewer).get(`/incidents/${owned.id}/activities`)).body.data.items;
    expect(entry).toMatchObject({ type: 'ASSIGNEE_CHANGED', actor: { id: world.incoming.id } });
    expect(entry.message).toContain('Assigned to Incoming Engineer (was Outgoing Engineer)');
    // The snapshot still says who had it at the time.
    expect(data.incidentSnapshots.map((item) => item.assigneeName)).toEqual([null, 'Outgoing Engineer']);
  });

  it('leaves resolved incidents and other people’s work alone', async () => {
    const [resolved, claimed, open] = [await mine(), await mine(), await mine()];
    const handoff = await publish([resolved, claimed, open]);
    await advanceTo(world.engineer, resolved.id, 'RESOLVED');
    const other = await createUser();
    await as(other).patch(`/incidents/${claimed.id}`, { assigneeId: other.id });

    const { data } = (await accept(world.incoming, handoff.id)).body;
    expect(data.events[0].description).toBe('Accepted responsibility and took over 1 incident');
    expect(await assigneeOf(resolved)).toBe(world.engineer.id);
    expect(await assigneeOf(claimed)).toBe(other.id);
    expect(await assigneeOf(open)).toBe(world.incoming.id);
  });

  it('changes no incident unless asked to', async () => {
    const incident = await mine();
    const { id } = await publish([incident]);
    expect((await accept(world.incoming, id, {})).status).toBe(200);
    expect(await assigneeOf(incident)).toBe(world.engineer.id);
  });

  it('assigns to the incoming engineer when an administrator accepts for them', async () => {
    const incident = await mine();
    const { id } = await publish([incident]);
    expect((await accept(world.admin, id)).status).toBe(200);
    expect(await assigneeOf(incident)).toBe(world.incoming.id);
  });

  it('happens exactly once with simultaneous requests', async () => {
    const incident = await mine();
    const { id } = await publish([incident]);
    const responses = await Promise.all([accept(world.incoming, id), accept(world.incoming, id), accept(world.admin, id)]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409, 409]);
    const { items } = (await as(world.viewer).get(`/incidents/${incident.id}/activities`)).body.data;
    expect(items.filter((item) => item.type === 'ASSIGNEE_CHANGED')).toHaveLength(1);
  });
});
