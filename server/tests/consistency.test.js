import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { disconnectDatabase, supportsTransactions } from '../src/config/database.js';
import { Handoff } from '../src/models/Handoff.js';
import { Incident } from '../src/models/Incident.js';
import { IncidentActivity } from '../src/models/IncidentActivity.js';
import { IncidentComment } from '../src/models/IncidentComment.js';
import { as, createWorld, handoffBody, incidentBody, reportIncident, useDatabase } from './support/harness.js';

/**
 * An incident change and its audit entry must succeed or fail together. The same checks run
 * against a replica set (real transactions) and a standalone server (compensating writes).
 */
function sharedChecks() {
  afterEach(() => vi.restoreAllMocks());
  const breakAuditTrail = () =>
    vi.spyOn(IncidentActivity, 'insertMany').mockRejectedValue(new Error('disk full: /secret/path'));

  it('leaves no incident behind when its audit entry fails', async () => {
    const { engineer, service } = await createWorld();
    breakAuditTrail();
    const response = await as(engineer).post('/incidents', incidentBody(service));
    expect(response.status).toBe(500);
    // Internal details must not reach the client.
    expect(JSON.stringify(response.body)).not.toContain('secret');
    expect(await Incident.countDocuments()).toBe(0);
  });

  it('restores the incident when recording an update fails', async () => {
    const { engineer, service } = await createWorld();
    const { id } = await reportIncident(engineer, service);
    const before = await Incident.findById(id).lean();
    breakAuditTrail();
    await as(engineer).patch(`/incidents/${id}`, { title: 'Should not stick', severity: 'LOW' });
    await as(engineer).patch(`/incidents/${id}/status`, { status: 'ACKNOWLEDGED' });
    await as(engineer).post(`/incidents/${id}/comments`, { content: 'Should not stick' });
    expect(await Incident.findById(id).lean()).toEqual(before);
    expect(await IncidentComment.countDocuments()).toBe(0);
  });

  it('neither accepts a handoff nor moves its incidents when the takeover fails', async () => {
    const { engineer, incoming, service } = await createWorld();
    const incident = await reportIncident(engineer, service, { assigneeId: engineer.id });
    const { id } = (await as(engineer).post('/handoffs', handoffBody(incoming, [incident]))).body.data;
    await as(engineer).post(`/handoffs/${id}/publish`);
    const before = [await Handoff.findById(id).lean(), await Incident.findById(incident.id).lean()];

    breakAuditTrail();
    expect((await as(incoming).post(`/handoffs/${id}/acknowledge`, { takeOver: true })).status).toBe(500);
    expect([await Handoff.findById(id).lean(), await Incident.findById(incident.id).lean()]).toEqual(before);

    vi.restoreAllMocks();
    expect((await as(incoming).post(`/handoffs/${id}/acknowledge`, { takeOver: true })).status).toBe(200);
  });
}

describe('on a replica set', () => {
  useDatabase();
  it('uses transactions', () => expect(supportsTransactions()).toBe(true));
  sharedChecks();
});

describe('on a standalone server', () => {
  let server;
  beforeAll(async () => {
    server = await MongoMemoryServer.create();
  });
  afterAll(() => server.stop());
  useDatabase(() => server.getUri());
  it('falls back to compensating writes', () => expect(supportsTransactions()).toBe(false));
  sharedChecks();
});

describe('without a database', () => {
  it('reports the outage instead of claiming to be healthy', async () => {
    const { createApp } = await import('../src/app.js');
    const { default: request } = await import('supertest');
    await disconnectDatabase();
    const app = createApp({ clientDirectory: 'none' });
    const health = await request(app).get('/api/v1/health');
    expect(health.status).toBe(503);
    expect(health.body.error.details).toEqual({ application: 'up', database: 'disconnected' });
    expect((await request(app).get('/api/v1/incidents')).body.error.code).toBe('DATABASE_UNAVAILABLE');
  });
});
