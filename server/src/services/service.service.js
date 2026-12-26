import mongoose from 'mongoose';
import { SEVERITIES } from '../config/constants.js';
import { Incident } from '../models/Incident.js';
import { Runbook } from '../models/Runbook.js';
import { Service } from '../models/Service.js';
import { conflict, notFound } from '../utils/errors.js';
import { plural, toSearchRegex } from '../utils/http.js';
import { presentIncident, presentPerson, refId } from '../utils/present.js';
import { deriveServiceHealth } from '../utils/serviceHealth.js';
import { assertActiveOperators } from './user.service.js';

/** Active incident counts per service and severity, in one query for any number of services. */
async function summariseActiveIncidents(serviceIds) {
  const rows = await Incident.aggregate([
    { $match: { serviceId: { $in: serviceIds }, status: { $ne: 'RESOLVED' } } },
    { $group: { _id: { serviceId: '$serviceId', severity: '$severity' }, count: { $sum: 1 } } },
  ]);
  const byService = new Map();
  for (const { _id, count } of rows) {
    const key = String(_id.serviceId);
    byService.set(key, { ...byService.get(key), [_id.severity]: count });
  }
  return byService;
}

function presentService(service, severityCounts = {}) {
  return {
    id: refId(service),
    name: service.name,
    slug: service.slug,
    description: service.description,
    owner: presentPerson(service.ownerId),
    isActive: service.isActive,
    health: deriveServiceHealth(Object.keys(severityCounts)),
    activeIncidentCount: Object.values(severityCounts).reduce((sum, count) => sum + count, 0),
    activeBySeverity: Object.fromEntries(SEVERITIES.map((severity) => [severity, severityCounts[severity] ?? 0])),
    createdAt: service.createdAt,
    updatedAt: service.updatedAt,
  };
}

export async function listServices({ search, isActive } = {}) {
  const filter = {};
  if (isActive !== undefined) filter.isActive = isActive;
  if (search) {
    const pattern = toSearchRegex(search);
    filter.$or = [{ name: pattern }, { slug: pattern }, { description: pattern }];
  }
  const services = await Service.find(filter)
    .sort({ isActive: -1, name: 1 })
    .populate('ownerId', 'name')
    .lean();
  const counts = await summariseActiveIncidents(services.map((service) => service._id));
  return services.map((service) => presentService(service, counts.get(String(service._id))));
}

export async function getService(id) {
  const service = await Service.findById(id).populate('ownerId', 'name').lean();
  if (!service) throw notFound('Service');

  const people = [
    { path: 'reporterId', select: 'name' },
    { path: 'assigneeId', select: 'name' },
    { path: 'serviceId', select: 'name slug isActive' },
  ];
  const [counts, active, resolved, totalIncidents, runbooks] = await Promise.all([
    summariseActiveIncidents([service._id]),
    Incident.find({ serviceId: id, status: { $ne: 'RESOLVED' } })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate(people)
      .lean(),
    Incident.find({ serviceId: id, status: 'RESOLVED' })
      .sort({ resolvedAt: -1 })
      .limit(10)
      .populate(people)
      .lean(),
    Incident.countDocuments({ serviceId: id }),
    Runbook.find({ serviceId: id }).select('title description').sort({ title: 1 }).lean(),
  ]);
  const now = new Date();

  return {
    ...presentService(service, counts.get(String(service._id))),
    totalIncidentCount: totalIncidents,
    activeIncidents: active.map((incident) => presentIncident(incident, now)),
    recentResolvedIncidents: resolved.map((incident) => presentIncident(incident, now)),
    runbooks: runbooks.map(({ _id, title, description }) => ({ id: String(_id), title, description })),
  };
}

export async function createService(input) {
  await assertActiveOperators([input.ownerId], 'ownerId', 'The owner');
  const service = await Service.create(input);
  return getService(service._id);
}

export async function updateService(id, changes) {
  if (changes.isActive === false) await assertCanRetire(id);
  if (changes.ownerId) await assertActiveOperators([changes.ownerId], 'ownerId', 'The owner');
  const service = await Service.findByIdAndUpdate(id, { $set: changes }, { runValidators: true });
  if (!service) throw notFound('Service');
  return getService(id);
}

async function assertCanRetire(id) {
  const active = await Incident.countDocuments({
    serviceId: new mongoose.Types.ObjectId(id),
    status: { $ne: 'RESOLVED' },
  });
  if (active > 0) {
    throw conflict('SERVICE_IN_USE', `Resolve the ${plural(active, 'active incident')} on this service before retiring it.`);
  }
}

/** Services are never hard-deleted: incidents, runbooks and history still refer to them. */
export const retireService = (id) => updateService(id, { isActive: false });
