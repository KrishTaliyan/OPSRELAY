import { ACTION_STATUS, ENVIRONMENT, HANDOFF_STATUS, INCIDENT_STATUS, SEVERITY } from '../../lib/options.js';
import { formatDateTime } from '../../utils/format.js';

const section = (title, body) => (body ? [`*${title}*`, body, ''] : []);
const labelled = (label, text) => (text ? [`   ${label}: ${text.replace(/\s*\n\s*/g, ' ')}`] : []);

/** A handoff as plain text for a chat message or email. Asterisks show as bold in most chat tools. */
export function handoffToText(handoff, url) {
  const incidents = handoff.incidentSnapshots.flatMap((snapshot) => [
    `• ${snapshot.incidentNumber} ${snapshot.title}`,
    `   ${SEVERITY[snapshot.severity]}, ${INCIDENT_STATUS[snapshot.status].toLowerCase()}, ${snapshot.serviceName} (${ENVIRONMENT[snapshot.environment].toLowerCase()})`,
    ...labelled('So far', snapshot.investigationContext),
    ...labelled('Blocked by', snapshot.blocker),
    ...labelled('Do next', snapshot.nextAction),
  ]);
  const actions = handoff.actionItems.map(
    (item) =>
      `• ${item.description} (${item.owner?.name ?? 'no owner'}, ${ACTION_STATUS[item.status].toLowerCase()}${item.dueAt ? `, due ${formatDateTime(item.dueAt)}` : ''})`,
  );

  return [
    `*${handoff.title}*`,
    `${handoff.outgoingEngineer.name} to ${handoff.incomingEngineer.name}, ${formatDateTime(handoff.shiftStartAt)} to ${formatDateTime(handoff.shiftEndAt)}. ${HANDOFF_STATUS[handoff.status]}.`,
    '',
    ...section('Summary', handoff.summary),
    ...section('Focus for the next shift', handoff.operationalFocus),
    ...section('Blockers', handoff.blockers),
    ...section(`Incidents at handoff (${handoff.incidentSnapshots.length})`, incidents.join('\n')),
    ...section('Action items', actions.join('\n')),
    ...section('Notes', handoff.notes),
    url,
  ].join('\n');
}
