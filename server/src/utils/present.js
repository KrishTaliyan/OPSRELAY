import { evaluateSla } from './sla.js';

/**
 * Presenters map lean database documents to the API shape. Listing fields explicitly means a
 * new database field is never exposed by accident.
 */

/** Accepts either a populated document or a bare ObjectId. */
export const refId = (ref) => (ref ? String(ref._id ?? ref) : null);

export const presentPerson = (user) =>
  user ? { id: refId(user), name: user.name ?? 'Unknown user' } : null;

export function presentUser(user) {
  return {
    id: refId(user),
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

export const presentServiceRef = (service) =>
  service
    ? { id: refId(service), name: service.name, slug: service.slug, isActive: service.isActive }
    : null;

export function presentIncident(incident, now = new Date()) {
  return {
    id: refId(incident),
    incidentNumber: incident.incidentNumber,
    title: incident.title,
    description: incident.description,
    severity: incident.severity,
    status: incident.status,
    environment: incident.environment,
    impactDescription: incident.impactDescription,
    tags: incident.tags,
    service: presentServiceRef(incident.serviceId),
    reporter: presentPerson(incident.reporterId),
    assignee: presentPerson(incident.assigneeId),
    sla: evaluateSla(incident, now),
    acknowledgedAt: incident.acknowledgedAt,
    resolvedAt: incident.resolvedAt,
    createdAt: incident.createdAt,
    updatedAt: incident.updatedAt,
  };
}

export const presentActionItem = (item) => ({
  id: refId(item),
  description: item.description,
  owner: presentPerson(item.ownerId),
  dueAt: item.dueAt,
  status: item.status,
  createdAt: item.createdAt,
  completedAt: item.completedAt,
});
