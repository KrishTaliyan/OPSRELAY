import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, inject } from 'vitest';
import { createApp } from '../../src/app.js';
import { connectDatabase, disconnectDatabase } from '../../src/config/database.js';
import { Incident } from '../../src/models/Incident.js';
import { Service } from '../../src/models/Service.js';
import { User } from '../../src/models/User.js';
import { SESSION_COOKIE, signSessionToken } from '../../src/utils/session.js';

export const HOUR = 60 * 60 * 1000;
export const MISSING_ID = 'aaaaaaaaaaaaaaaaaaaaaaaa';

let app;

/** Connects this test file to its own database and empties it before every test. */
export function useDatabase(getUri = () => inject('mongoUri')) {
  beforeAll(async () => {
    const uri = new URL(getUri());
    uri.pathname = `/test-${randomUUID()}`;
    await connectDatabase(uri.toString());
  });
  beforeEach(async () => {
    app = createApp({ clientDirectory: 'none' });
    await Promise.all(Object.values(mongoose.models).map((model) => model.collection.deleteMany({})));
  });
  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });
}

/** Sends requests as `user`, or anonymously when no user is given. */
export function as(user) {
  const send = (method) => (path, body) => {
    const call = request(app)[method](`/api/v1${path}`);
    if (user) call.set('Cookie', `${SESSION_COOKIE}=${signSessionToken(user.id)}`);
    return body === undefined ? call : call.send(body);
  };
  return { get: send('get'), post: send('post'), patch: send('patch'), delete: send('delete') };
}

export const anonymous = () => as(null);

let counter = 0;

export async function createUser(role = 'ENGINEER', overrides = {}) {
  counter += 1;
  const user = await User.create({
    name: `${role} ${counter}`,
    email: `user${counter}@test.local`,
    passwordHash: 'not-a-real-hash',
    role,
    ...overrides,
  });
  return { id: String(user._id), name: user.name, email: user.email, role };
}

export async function createService(owner, overrides = {}) {
  counter += 1;
  const service = await Service.create({
    name: `Service ${counter}`,
    slug: `service-${counter}`,
    description: 'A service used by the test suite.',
    ownerId: owner.id,
    ...overrides,
  });
  return { id: String(service._id), name: service.name };
}

/** A user of each role, a second engineer, and a service. */
export async function createWorld() {
  const [admin, engineer, incoming, viewer] = await Promise.all([
    createUser('ADMIN'),
    createUser('ENGINEER', { name: 'Outgoing Engineer' }),
    createUser('ENGINEER', { name: 'Incoming Engineer' }),
    createUser('VIEWER'),
  ]);
  const service = await createService(admin);
  return { admin, engineer, incoming, viewer, service };
}

export const incidentBody = (service, overrides = {}) => ({
  title: 'Checkout is failing',
  description: 'Payments time out for some customers.',
  serviceId: service.id,
  environment: 'PRODUCTION',
  severity: 'HIGH',
  ...overrides,
});

export async function reportIncident(user, service, overrides) {
  const response = await as(user).post('/incidents', incidentBody(service, overrides));
  if (response.status !== 201) throw new Error(JSON.stringify(response.body));
  return response.body.data;
}

const LIFECYCLE = ['ACKNOWLEDGED', 'INVESTIGATING', 'MONITORING', 'RESOLVED'];

/** Walks an incident through the real API until it reaches `target`. */
export async function advanceTo(user, incidentId, target) {
  const { status: current } = await Incident.findById(incidentId).lean();
  const steps = LIFECYCLE.slice(LIFECYCLE.indexOf(current) + 1, LIFECYCLE.indexOf(target) + 1);
  for (const status of steps) {
    const response = await as(user).patch(`/incidents/${incidentId}/status`, { status });
    if (response.status !== 200) throw new Error(JSON.stringify(response.body));
  }
}

export const handoffBody = (incoming, incidents = [], overrides = {}) => ({
  title: 'Day shift to night shift',
  shiftStartAt: new Date(Date.now() - 8 * HOUR).toISOString(),
  shiftEndAt: new Date().toISOString(),
  incomingEngineerId: incoming.id,
  summary: 'One open payment problem.',
  incidents: incidents.map((incident) => ({
    incidentId: incident.id,
    investigationContext: 'Ruled out the processor.',
    blocker: 'Waiting for approval.',
    nextAction: 'Restart the workers.',
  })),
  ...overrides,
});
