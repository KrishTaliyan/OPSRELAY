import { describe, expect, it } from 'vitest';
import { as, advanceTo, createWorld, reportIncident, useDatabase } from './support/harness.js';
import { deriveServiceHealth } from '../src/utils/serviceHealth.js';

describe('deriveServiceHealth', () => {
  it.each([
    [['CRITICAL'], 'OUTAGE'],
    [['LOW', 'HIGH', 'CRITICAL'], 'OUTAGE'],
    [['HIGH'], 'DEGRADED'],
    [['MEDIUM', 'LOW'], 'DEGRADED'],
    [['LOW'], 'OPERATIONAL'],
    [[], 'OPERATIONAL'],
  ])('%j is %s', (severities, health) => {
    expect(deriveServiceHealth(severities)).toBe(health);
  });
});

describe('service catalog', () => {
  useDatabase();

  it('derives health from active incidents and ignores resolved ones', async () => {
    const { admin, engineer, service } = await createWorld();
    const critical = await reportIncident(engineer, service, { severity: 'CRITICAL' });
    await reportIncident(engineer, service, { severity: 'MEDIUM' });
    const health = async () => (await as(engineer).get(`/services/${service.id}`)).body.data.health;

    expect(await health()).toBe('OUTAGE');
    await advanceTo(admin, critical.id, 'RESOLVED');
    expect(await health()).toBe('DEGRADED');
  });

  it('retires instead of deleting, and refuses while incidents are active', async () => {
    const { admin, engineer, service } = await createWorld();
    const incident = await reportIncident(engineer, service);

    const blocked = await as(admin).delete(`/services/${service.id}`);
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe('SERVICE_IN_USE');

    await advanceTo(engineer, incident.id, 'RESOLVED');
    const retired = await as(admin).delete(`/services/${service.id}`);
    expect(retired.body.data.isActive).toBe(false);
    expect((await as(engineer).get(`/incidents/${incident.id}`)).body.data.service.name).toBe(service.name);
  });

  it('rejects a duplicate slug and non-administrators', async () => {
    const { admin, engineer } = await createWorld();
    const body = { name: 'Search', slug: 'search', description: 'Finds things for people.', ownerId: engineer.id };
    expect((await as(engineer).post('/services', body)).status).toBe(403);
    expect((await as(admin).post('/services', body)).status).toBe(201);
    const duplicate = await as(admin).post('/services', body);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.details[0].path).toBe('slug');
  });
});
