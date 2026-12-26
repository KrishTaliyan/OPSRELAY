import { Incident } from '../models/Incident.js';
import { IncidentComment } from '../models/IncidentComment.js';
import { conflict, invalidReference } from '../utils/errors.js';

/** The newest investigation note of each incident, by incident id. */
export async function findLatestNotes(incidentIds) {
  const notes = await IncidentComment.aggregate([
    { $match: { incidentId: { $in: incidentIds }, type: 'INVESTIGATION' } },
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $group: {
        _id: '$incidentId',
        content: { $first: '$content' },
        createdAt: { $first: '$createdAt' },
        authorId: { $first: '$authorId' },
      },
    },
    { $lookup: { from: 'users', localField: 'authorId', foreignField: '_id', as: 'author' } },
    { $project: { content: 1, createdAt: 1, authorName: { $first: '$author.name' } } },
  ]);
  return new Map(
    notes.map(({ _id, content, authorName, createdAt }) => [String(_id), { content, authorName, createdAt }]),
  );
}

/**
 * Builds historical snapshots from the database.
 *
 * Callers supply only incident ids and the outgoing engineer's own notes. Everything factual
 * (title, severity, status, service, assignee, latest note) is read here, so a client cannot
 * misrepresent an incident in a handoff.
 */
export async function buildIncidentSnapshots(selections, capturedAt = new Date()) {
  if (selections.length === 0) return [];

  const incidents = await Incident.find({ _id: { $in: selections.map((s) => s.incidentId) } })
    .populate('serviceId', 'name')
    .populate('assigneeId', 'name')
    .lean();
  const byId = new Map(incidents.map((incident) => [String(incident._id), incident]));

  if (selections.some((selection) => !byId.has(String(selection.incidentId)))) {
    throw invalidReference('incidents', 'One or more selected incidents no longer exist.');
  }
  const resolved = incidents.filter((incident) => incident.status === 'RESOLVED');
  if (resolved.length) {
    const numbers = resolved.map((incident) => incident.incidentNumber).join(', ');
    throw conflict('INCIDENT_RESOLVED', `Remove incidents that are already resolved: ${numbers}.`, [
      { path: 'incidents', message: `Already resolved: ${numbers}.` },
    ]);
  }

  const latestNotes = await findLatestNotes(incidents.map((incident) => incident._id));
  return selections.map((selection) => {
    const incident = byId.get(String(selection.incidentId));
    return {
      incidentId: incident._id,
      incidentNumber: incident.incidentNumber,
      title: incident.title,
      severity: incident.severity,
      status: incident.status,
      environment: incident.environment,
      serviceName: incident.serviceId.name,
      assigneeName: incident.assigneeId?.name ?? null,
      lastUpdatedAt: incident.updatedAt,
      slaDeadlineAt: incident.slaDeadlineAt,
      capturedAt,
      latestNote: latestNotes.get(String(incident._id)) ?? null,
      investigationContext: selection.investigationContext,
      blocker: selection.blocker,
      nextAction: selection.nextAction,
    };
  });
}
