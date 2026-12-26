import { POSTMORTEM_STATUS } from '../config/constants.js';
import { Incident } from '../models/Incident.js';
import { IncidentActivity } from '../models/IncidentActivity.js';
import { Postmortem } from '../models/Postmortem.js';
import { notFound } from '../utils/errors.js';
import { presentServiceRef, refId } from '../utils/present.js';
import { compareIncidents } from '../utils/similarity.js';
import { findLatestNotes } from './handoff.snapshots.js';

const CANDIDATES = 300;
const RESULTS = 3;

/** What fixed each incident, from the most to the least deliberate record of it. */
async function findFixes(incidentIds) {
  const [postmortems, resolutions, notes] = await Promise.all([
    Postmortem.find({ incidentId: { $in: incidentIds }, status: POSTMORTEM_STATUS.COMPLETED })
      .select('incidentId resolution')
      .lean(),
    IncidentActivity.find({ incidentId: { $in: incidentIds }, type: 'RESOLVED' })
      .select('incidentId metadata')
      .sort({ createdAt: 1 })
      .lean(),
    findLatestNotes(incidentIds),
  ]);
  const fixes = new Map();
  for (const [id, note] of notes) fixes.set(id, { source: 'INVESTIGATION_NOTE', text: note.content });
  // Oldest first, so an incident that was reopened ends up with its final resolution.
  for (const { incidentId, metadata } of resolutions) {
    if (metadata?.note) fixes.set(String(incidentId), { source: 'RESOLUTION_NOTE', text: metadata.note });
  }
  for (const { incidentId, resolution } of postmortems) {
    fixes.set(String(incidentId), { source: 'POSTMORTEM', text: resolution });
  }
  return fixes;
}

/** Resolved incidents that look like this one, with what fixed them. */
export async function listSimilarIncidents(id) {
  const incident = await Incident.findById(id).select('title tags serviceId').lean();
  if (!incident) throw notFound('Incident');

  const candidates = await Incident.find({ _id: { $ne: incident._id }, status: 'RESOLVED' })
    .select('incidentNumber title tags severity serviceId createdAt resolvedAt')
    .sort({ resolvedAt: -1 })
    .limit(CANDIDATES)
    .lean();
  const matches = candidates
    .map((other) => ({ other, match: compareIncidents(incident, other) }))
    .filter(({ match }) => match)
    // Sorting is stable, so the most recent incident wins a tie.
    .sort((a, b) => b.match.score - a.match.score)
    .slice(0, RESULTS);
  if (matches.length === 0) return [];

  const fixes = await findFixes(matches.map(({ other }) => other._id));
  await Incident.populate(
    matches.map(({ other }) => other),
    { path: 'serviceId', select: 'name slug isActive' },
  );
  return matches.map(({ other, match }) => ({
    id: refId(other),
    incidentNumber: other.incidentNumber,
    title: other.title,
    severity: other.severity,
    service: presentServiceRef(other.serviceId),
    resolvedAt: other.resolvedAt,
    timeToResolveMs: other.resolvedAt - other.createdAt,
    reasons: match.reasons,
    fix: fixes.get(refId(other)) ?? null,
  }));
}
