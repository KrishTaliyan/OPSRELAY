import mongoose from 'mongoose';
import { DEMO_EMAILS } from '../config/constants.js';
import { isInsecureValue } from '../config/env.js';
import { Runbook } from '../models/Runbook.js';
import { Service } from '../models/Service.js';
import { User } from '../models/User.js';
import { hashPassword } from '../services/auth.service.js';
import { insertOnce, seedHandoff, seedId, seedIncident } from './builders.js';
import { handoffs, incidents, runbooks, services, users } from './data.js';

/** The published demo password from .env.example. */
export const DEMO_PASSWORD = 'OpsRelay-Demo-2026';

export function assertSeedPassword(password, isProduction, demoPassword) {
  if (!password) throw new Error('SEED_PASSWORD is required. Copy .env.example to .env, or set it.');
  if (password.length < 10) throw new Error('SEED_PASSWORD must be at least 10 characters.');
  if (password === demoPassword) {
    throw new Error('SEED_PASSWORD must differ from DEMO_PASSWORD, which visitors can see.');
  }
  if (isProduction && (password === DEMO_PASSWORD || password.length < 12 || isInsecureValue(password))) {
    throw new Error('Refusing to seed production with a default or weak SEED_PASSWORD (use 12+ characters).');
  }
}

const countTrue = (results) => results.filter(Boolean).length;

/** Creates whatever sample records are missing. Existing records are never modified. */
export async function seedDatabase({ password, demoPassword = password, now = new Date() }) {
  const inserted = {};
  const userIds = {};
  const serviceIds = {};

  const passwordHash = await hashPassword(password);
  const demoPasswordHash = await hashPassword(demoPassword);
  inserted.users = 0;
  for (const { key, ...user } of users) {
    // Matched by email, so an account created by hand is reused rather than duplicated.
    const existing = await User.findOne({ email: user.email }).select('_id').lean();
    userIds[key] = existing?._id ?? seedId(`user:${key}`);
    if (existing) continue;
    await insertOnce(User, {
      _id: userIds[key],
      ...user,
      passwordHash: DEMO_EMAILS.includes(user.email) ? demoPasswordHash : passwordHash,
      createdAt: now,
      updatedAt: now,
    });
    inserted.users += 1;
  }

  inserted.services = 0;
  for (const { key, owner, ...service } of services) {
    const existing = await Service.findOne({ slug: service.slug }).select('_id').lean();
    serviceIds[key] = existing?._id ?? seedId(`service:${key}`);
    if (existing) continue;
    await insertOnce(Service, {
      _id: serviceIds[key],
      ...service,
      ownerId: userIds[owner],
      createdAt: now,
      updatedAt: now,
    });
    inserted.services += 1;
  }

  inserted.runbooks = countTrue(
    await Promise.all(
      runbooks.map(({ service, ...runbook }) =>
        insertOnce(Runbook, {
          _id: seedId(`runbook:${service}`),
          ...runbook,
          serviceId: serviceIds[service],
          createdById: userIds.admin,
          isSample: true,
          createdAt: now,
          updatedAt: now,
        }),
      ),
    ),
  );

  const context = {
    now,
    userIds,
    serviceIds,
    incidentSource: incidents,
    userNames: Object.fromEntries(users.map((user) => [user.key, user.name])),
    serviceNames: Object.fromEntries(services.map((service) => [service.key, service.name])),
  };

  // Oldest first, one at a time, so incident numbers follow chronological order.
  inserted.incidents = 0;
  for (const incident of incidents) {
    if (await seedIncident(incident, context)) inserted.incidents += 1;
  }
  inserted.handoffs = 0;
  for (const handoff of handoffs) {
    if (await seedHandoff(handoff, context)) inserted.handoffs += 1;
  }
  return inserted;
}

/** Empties OpsRelay's own collections and leaves anything else in the database alone. */
export async function clearDatabase() {
  // Uses the driver directly because the audit trail model refuses deletes by design.
  await Promise.all(Object.values(mongoose.models).map((model) => model.collection.deleteMany({})));
}
