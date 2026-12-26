import { listHandoffs } from './handoff.service.js';
import { listIncidents } from './incident.service.js';
import { listRunbooks } from './runbook.service.js';
import { listServices } from './service.service.js';
import { listUsers } from './user.service.js';

const LIMIT = 5;

/**
 * Searches everything at once. It reuses the list queries, so drafts and email addresses stay
 * hidden from the same people as everywhere else.
 */
export async function searchEverything({ q }, user) {
  const page = { search: q, page: 1, limit: LIMIT };
  const [incidents, handoffs, runbooks, services, people] = await Promise.all([
    listIncidents({ ...page, sortBy: 'updatedAt', sortOrder: 'desc' }),
    listHandoffs(page, user),
    listRunbooks(page),
    listServices({ search: q }),
    listUsers({ search: q }, user),
  ]);
  return {
    incidents: incidents.items.map(({ id, incidentNumber, title, severity, status }) => ({
      id,
      incidentNumber,
      title,
      severity,
      status,
    })),
    handoffs: handoffs.items.map(({ id, title, status, outgoingEngineer, incomingEngineer }) => ({
      id,
      title,
      status,
      outgoingEngineer,
      incomingEngineer,
    })),
    runbooks: runbooks.items.map(({ id, title, service }) => ({ id, title, service })),
    services: services.slice(0, LIMIT).map(({ id, name, health }) => ({ id, name, health })),
    people: people.slice(0, LIMIT).map(({ id, name, role }) => ({ id, name, role })),
  };
}
