import { Incident } from '../models/Incident.js';
import { invalidReference } from '../utils/errors.js';
import { findLatestNotes } from './handoff.snapshots.js';

const MOST_URGENT_FIRST = { slaDeadlineAt: 1, _id: 1 };

/** Unresolved incidents that `engineerId` is responsible for, and so should not leave behind. */
const findOwnIncidents = (engineerId) =>
  Incident.find({ assigneeId: engineerId, status: { $ne: 'RESOLVED' } })
    .select('incidentNumber title severity status')
    .sort(MOST_URGENT_FIRST)
    .lean();

/**
 * Asks the questions the next engineer would ask. Every question counts the same, so the result
 * is a plain "8 of 10 answered" rather than a score that nobody can explain.
 *
 * `selected`:   incidents in the handoff, with what has been written about each one
 * `leftBehind`: unresolved incidents of the outgoing engineer that are not in the handoff
 */
export function checkContinuity({ hasSummary, selected, leftBehind }) {
  const gaps = [];
  let total = 0;
  const ask = (isAnswered, code, message, incident) => {
    total += 1;
    if (isAnswered) return;
    gaps.push({
      code,
      message,
      incidentId: incident ? String(incident._id) : null,
      incidentNumber: incident?.incidentNumber ?? null,
    });
  };

  ask(hasSummary, 'NO_SUMMARY', 'There is no shift summary.');
  ask(selected.length > 0, 'NO_INCIDENTS', 'No incident is selected.');
  for (const { incident, hasContext, hasNextAction } of selected) {
    ask(hasContext, 'NO_CONTEXT', 'Nothing says what has been found so far.', incident);
    ask(hasNextAction, 'NO_NEXT_ACTION', 'There is no recommended next action.', incident);
    ask(Boolean(incident.assigneeId), 'NO_OWNER', 'Nobody is assigned.', incident);
  }
  for (const incident of leftBehind) {
    ask(false, 'LEFT_BEHIND', 'Still assigned to the outgoing engineer, but not in this handoff.', incident);
  }
  return { passed: total - gaps.length, total, gaps };
}

/**
 * Checks a handoff against the live incidents. `incidents` holds ids and whether the engineer
 * wrote something, never the text itself, so the form can ask again without sending its content.
 */
export async function assessContinuity({ outgoingEngineerId, hasSummary, incidents }) {
  const ids = incidents.map((item) => item.incidentId);
  const [documents, own] = await Promise.all([
    Incident.find({ _id: { $in: ids } }).select('incidentNumber assigneeId').lean(),
    findOwnIncidents(outgoingEngineerId),
  ]);
  const byId = new Map(documents.map((incident) => [String(incident._id), incident]));
  if (ids.some((id) => !byId.has(String(id)))) {
    throw invalidReference('incidents', 'One or more selected incidents no longer exist.');
  }
  // Publishing falls back to the latest investigation note, so a note counts as context.
  const notes = await findLatestNotes(documents.map((incident) => incident._id));

  return checkContinuity({
    hasSummary,
    selected: incidents.map((item) => ({
      incident: byId.get(String(item.incidentId)),
      hasContext: item.hasContext || notes.has(String(item.incidentId)),
      hasNextAction: item.hasNextAction,
    })),
    leftBehind: own.filter((incident) => !byId.has(String(incident._id))),
  });
}

/** The same check for a stored handoff. */
export const assessHandoff = (handoff, outgoingEngineerId = handoff.outgoingEngineerId) =>
  assessContinuity({
    outgoingEngineerId,
    hasSummary: Boolean(handoff.summary),
    incidents: handoff.incidentSnapshots.map((snapshot) => ({
      incidentId: snapshot.incidentId,
      hasContext: Boolean(snapshot.investigationContext),
      hasNextAction: Boolean(snapshot.nextAction),
    })),
  });

/** A starting point for a new handoff: everything the engineer still has open. */
export async function suggestIncidents({ outgoingEngineerId }) {
  const incidents = await findOwnIncidents(outgoingEngineerId);
  const notes = await findLatestNotes(incidents.map((incident) => incident._id));
  return incidents.map(({ _id, incidentNumber, title, severity, status }) => ({
    id: String(_id),
    incidentNumber,
    title,
    severity,
    status,
    latestNote: notes.get(String(_id)) ?? null,
  }));
}
