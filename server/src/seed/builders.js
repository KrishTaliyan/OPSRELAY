import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import { nextSequence } from '../models/Counter.js';
import { Handoff } from '../models/Handoff.js';
import { Incident } from '../models/Incident.js';
import { IncidentActivity } from '../models/IncidentActivity.js';
import { IncidentComment } from '../models/IncidentComment.js';
import { Postmortem } from '../models/Postmortem.js';
import { checkContinuity } from '../services/handoff.continuity.js';
import { plural } from '../utils/http.js';
import { createSlaSnapshot } from '../utils/sla.js';

const MINUTE = 60_000;

/** The same key always gives the same id, which is what makes re-running the seed safe. */
export const seedId = (key) =>
  new mongoose.Types.ObjectId(createHash('sha256').update(`opsrelay-seed:${key}`).digest('hex').slice(0, 24));

/** Validates and inserts a document with explicit timestamps, unless it already exists. */
export async function insertOnce(Model, document) {
  if (await Model.exists({ _id: document._id })) return false;
  await new Model(document).save({ timestamps: false });
  return true;
}

/** Status, assignee-independent facts and notes of an incident at a point in time. */
function stateAt(incident, startedAt, time) {
  const elapsed = (time - startedAt) / MINUTE;
  const steps = incident.steps.filter((step) => step.at <= elapsed);
  const notes = incident.notes.filter((note) => note.at <= elapsed);
  const lastChange = Math.max(0, ...steps.map((step) => step.at), ...notes.map((note) => note.at));
  return {
    status: steps.at(-1)?.to ?? 'OPEN',
    latestNote: notes.filter((note) => note.type === 'INVESTIGATION').at(-1) ?? null,
    lastUpdatedAt: new Date(startedAt.getTime() + lastChange * MINUTE),
  };
}

export async function seedIncident(incident, { now, userIds, serviceIds }) {
  const _id = seedId(`incident:${incident.key}`);
  if (await Incident.exists({ _id })) return false;

  const createdAt = new Date(now.getTime() - incident.startedAgo * MINUTE);
  const at = (offset) => new Date(createdAt.getTime() + offset * MINUTE);
  const reachedAt = (status) => {
    const step = incident.steps.find((candidate) => candidate.to === status);
    return step ? at(step.at) : null;
  };

  const activities = [
    {
      at: 0,
      by: incident.reporter,
      type: 'CREATED',
      message: `Reported a ${incident.severity.toLowerCase()} severity incident`,
      metadata: { severity: incident.severity },
    },
  ];
  let status = 'OPEN';
  for (const step of incident.steps) {
    activities.push({
      at: step.at,
      by: step.by,
      type: { ACKNOWLEDGED: 'ACKNOWLEDGED', RESOLVED: 'RESOLVED' }[step.to] ?? 'STATUS_CHANGED',
      message: `Status changed from ${status} to ${step.to}${step.note ? `: ${step.note}` : ''}`,
      metadata: { from: status, to: step.to, ...(step.note && { note: step.note }) },
    });
    status = step.to;
  }

  const comments = incident.notes.map((note, index) => ({
    _id: seedId(`comment:${incident.key}:${index}`),
    incidentId: _id,
    authorId: userIds[note.by],
    type: note.type,
    content: note.content,
    createdAt: at(note.at),
  }));
  incident.notes.forEach((note, index) =>
    activities.push({
      at: note.at,
      by: note.by,
      type: note.type === 'INVESTIGATION' ? 'INVESTIGATION_NOTE_ADDED' : 'COMMENT_ADDED',
      message: note.type === 'INVESTIGATION' ? 'Added an investigation note' : 'Added a comment',
      metadata: { commentId: comments[index]._id },
    }),
  );

  const { postmortem } = incident;
  if (postmortem) {
    activities.push({
      at: postmortem.at,
      by: postmortem.author,
      type: 'POSTMORTEM_CREATED',
      message: `Created the postmortem (${postmortem.status.toLowerCase()})`,
      metadata: { status: postmortem.status },
    });
    const writtenAt = at(postmortem.at);
    await insertOnce(Postmortem, {
      ...postmortem,
      _id: seedId(`postmortem:${incident.key}`),
      incidentId: _id,
      authorId: userIds[postmortem.author],
      actionItems: postmortem.actionItems.map((item, index) => ({
        _id: seedId(`postmortem:${incident.key}:${index}`),
        description: item.description,
        ownerId: userIds[item.owner],
        status: item.status,
        dueAt: at(postmortem.at + item.dueInDays * 24 * 60),
        createdAt: writtenAt,
        completedAt: item.completedAt ? at(item.completedAt) : null,
      })),
      createdAt: writtenAt,
      updatedAt: writtenAt,
    });
  }

  for (const comment of comments) await insertOnce(IncidentComment, comment);
  for (const [index, activity] of activities.entries()) {
    await insertOnce(IncidentActivity, {
      _id: seedId(`activity:${incident.key}:${index}`),
      incidentId: _id,
      actorId: userIds[activity.by],
      type: activity.type,
      message: activity.message,
      metadata: activity.metadata,
      createdAt: at(activity.at),
    });
  }

  // The incident goes in last: if the seed is interrupted, the next run finishes the job.
  const year = createdAt.getUTCFullYear();
  const sequence = await nextSequence(`incident-${year}`);
  return insertOnce(Incident, {
    _id,
    incidentNumber: `OPS-${year}-${String(sequence).padStart(4, '0')}`,
    title: incident.title,
    description: incident.description,
    impactDescription: incident.impact,
    serviceId: serviceIds[incident.service],
    environment: incident.environment,
    severity: incident.severity,
    status,
    reporterId: userIds[incident.reporter],
    assigneeId: incident.assignee ? userIds[incident.assignee] : null,
    tags: incident.tags,
    ...createSlaSnapshot(incident.severity, createdAt),
    acknowledgedAt: reachedAt('ACKNOWLEDGED'),
    resolvedAt: reachedAt('RESOLVED'),
    createdAt,
    updatedAt: stateAt(incident, createdAt, now).lastUpdatedAt,
  });
}

export async function seedHandoff(handoff, { now, userIds, incidentSource, userNames, serviceNames }) {
  const _id = seedId(`handoff:${handoff.key}`);
  if (await Handoff.exists({ _id })) return false;

  const ago = (minutes) => new Date(now.getTime() - minutes * MINUTE);
  const publishedAt = ago(handoff.publishedAgo);
  const draftedAt = ago(handoff.publishedAgo + 12);
  const acknowledgedAt = handoff.acknowledgedAgo ? ago(handoff.acknowledgedAgo) : null;

  const incidentSnapshots = [];
  for (const { incident: key, ...written } of handoff.incidents) {
    const source = incidentSource.find((candidate) => candidate.key === key);
    const stored = await Incident.findById(seedId(`incident:${key}`)).lean();
    const { status, latestNote, lastUpdatedAt } = stateAt(source, stored.createdAt, publishedAt);
    incidentSnapshots.push({
      ...written,
      incidentId: stored._id,
      incidentNumber: stored.incidentNumber,
      title: source.title,
      severity: source.severity,
      status,
      environment: source.environment,
      serviceName: serviceNames[source.service],
      assigneeName: source.assignee ? userNames[source.assignee] : null,
      lastUpdatedAt,
      slaDeadlineAt: stored.slaDeadlineAt,
      capturedAt: publishedAt,
      latestNote: latestNote && {
        content: latestNote.content,
        authorName: userNames[latestNote.by],
        createdAt: new Date(stored.createdAt.getTime() + latestNote.at * MINUTE),
      },
    });
  }

  const event = (type, by, description, createdAt) => ({ type, actorId: userIds[by], description, createdAt });
  const events = [
    event('DRAFTED', handoff.outgoing, `Drafted with ${plural(incidentSnapshots.length, 'incident')}`, draftedAt),
    ...handoff.actionItems.map((item) =>
      event('ACTION_ITEM_CREATED', handoff.outgoing, `Added action: ${item.description}`, draftedAt),
    ),
    event('PUBLISHED', handoff.outgoing, `Published with ${plural(incidentSnapshots.length, 'incident snapshot')}`, publishedAt),
  ];
  if (acknowledgedAt) {
    events.push(
      event('ACKNOWLEDGED', handoff.incoming, `Accepted responsibility: ${handoff.acknowledgementNote}`, acknowledgedAt),
    );
  }

  const actionItems = handoff.actionItems.map((item, index) => {
    let previous = 'PENDING';
    for (const update of item.updates) {
      events.push(
        event(
          'ACTION_ITEM_UPDATED',
          item.owner,
          `Moved “${item.description}” from ${previous} to ${update.status}`,
          ago(update.ago),
        ),
      );
      previous = update.status;
    }
    return {
      _id: seedId(`handoff:${handoff.key}:${index}`),
      description: item.description,
      ownerId: userIds[item.owner],
      dueAt: ago(item.dueAgo),
      status: item.status,
      createdAt: draftedAt,
      completedAt: item.status === 'COMPLETED' ? ago(item.updates.at(-1).ago) : null,
    };
  });
  events.sort((a, b) => a.createdAt - b.createdAt);

  return insertOnce(Handoff, {
    _id,
    title: handoff.title,
    shiftStartAt: ago(handoff.shiftStartAgo),
    shiftEndAt: ago(handoff.shiftEndAgo),
    outgoingEngineerId: userIds[handoff.outgoing],
    incomingEngineerId: userIds[handoff.incoming],
    createdById: userIds[handoff.outgoing],
    summary: handoff.summary,
    operationalFocus: handoff.operationalFocus,
    blockers: handoff.blockers,
    notes: handoff.notes,
    status: acknowledgedAt ? 'ACKNOWLEDGED' : 'PUBLISHED',
    incidentSnapshots,
    continuity: checkContinuity({
      hasSummary: Boolean(handoff.summary),
      selected: incidentSnapshots.map((snapshot) => ({
        incident: { ...snapshot, _id: snapshot.incidentId, assigneeId: snapshot.assigneeName },
        hasContext: Boolean(snapshot.investigationContext),
        hasNextAction: Boolean(snapshot.nextAction),
      })),
      leftBehind: [],
    }),
    actionItems,
    acknowledgementNote: handoff.acknowledgementNote ?? '',
    publishedAt,
    publishedById: userIds[handoff.outgoing],
    acknowledgedAt,
    acknowledgedById: acknowledgedAt ? userIds[handoff.incoming] : null,
    events,
    createdAt: draftedAt,
    updatedAt: events.at(-1).createdAt,
  });
}
