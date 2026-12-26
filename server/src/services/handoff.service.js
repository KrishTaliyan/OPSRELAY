import mongoose from 'mongoose';
import { runUnitOfWork } from '../config/database.js';
import { ACTION_STATUS, HANDOFF_STATUS, ROLES } from '../config/constants.js';
import { Handoff } from '../models/Handoff.js';
import { Incident } from '../models/Incident.js';
import { IncidentActivity } from '../models/IncidentActivity.js';
import { User } from '../models/User.js';
import { mergeActionItems } from '../utils/actionItems.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { paginate, plural, toSearchRegex } from '../utils/http.js';
import { presentActionItem, presentPerson, refId } from '../utils/present.js';
import { assessHandoff } from './handoff.continuity.js';
import {
  canAcknowledge,
  canComplete,
  canManageDraft,
  canUpdateActionItem,
  describeHandoffPermissions,
  handoffVisibilityFilter,
  openActionItems,
} from './handoff.policy.js';
import { buildIncidentSnapshots } from './handoff.snapshots.js';
import { assertActiveOperators } from './user.service.js';

const { DRAFT, PUBLISHED, ACKNOWLEDGED, COMPLETED } = HANDOFF_STATUS;
const MAX_SHIFT_MS = 7 * 24 * 60 * 60 * 1000;

const PEOPLE = [
  { path: 'outgoingEngineerId', select: 'name' },
  { path: 'incomingEngineerId', select: 'name' },
];
const DETAIL_PEOPLE = [
  ...PEOPLE,
  { path: 'createdById', select: 'name' },
  { path: 'publishedById', select: 'name' },
  { path: 'acknowledgedById', select: 'name' },
  { path: 'completedById', select: 'name' },
  { path: 'actionItems.ownerId', select: 'name' },
  { path: 'events.actorId', select: 'name' },
];

const event = (type, actor, description, createdAt) => ({ type, actorId: actor.id, description, createdAt });

/* ------------------------------------------------------------------ queries */

export function presentHandoffSummary(handoff) {
  return {
    id: refId(handoff),
    title: handoff.title,
    status: handoff.status,
    shiftStartAt: handoff.shiftStartAt,
    shiftEndAt: handoff.shiftEndAt,
    outgoingEngineer: presentPerson(handoff.outgoingEngineerId),
    incomingEngineer: presentPerson(handoff.incomingEngineerId),
    incidentCount: handoff.incidentSnapshots.length,
    actionItemCount: handoff.actionItems.length,
    openActionItemCount: openActionItems(handoff).length,
    publishedAt: handoff.publishedAt,
    acknowledgedAt: handoff.acknowledgedAt,
    completedAt: handoff.completedAt,
    updatedAt: handoff.updatedAt,
  };
}

/** Only the fields presentHandoffSummary needs; snapshots can be large. */
export const SUMMARY_FIELDS =
  'title status shiftStartAt shiftEndAt outgoingEngineerId incomingEngineerId publishedAt acknowledgedAt completedAt updatedAt incidentSnapshots.incidentId actionItems.status';

export async function listHandoffs(query, user) {
  const { page, limit, search, status, engineerId, box, from, to } = query;
  const all = [handoffVisibilityFilter(user)];
  if (status) all.push({ status });
  if (engineerId) {
    all.push({ $or: [{ outgoingEngineerId: engineerId }, { incomingEngineerId: engineerId }] });
  }
  // A draft is not "incoming" until it has been published.
  if (box === 'incoming') all.push({ incomingEngineerId: user.id, status: { $ne: DRAFT } });
  if (box === 'outgoing') all.push({ outgoingEngineerId: user.id });
  // Shifts that overlap the requested period.
  if (from) all.push({ shiftEndAt: { $gte: from } });
  if (to) all.push({ shiftStartAt: { $lte: to } });
  if (search) {
    const pattern = toSearchRegex(search);
    all.push({
      $or: [{ title: pattern }, { summary: pattern }, { 'incidentSnapshots.incidentNumber': pattern }],
    });
  }

  const filter = { $and: all };
  const [handoffs, total] = await Promise.all([
    Handoff.find(filter)
      .select(SUMMARY_FIELDS)
      .sort({ shiftEndAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate(PEOPLE)
      .lean(),
    Handoff.countDocuments(filter),
  ]);
  return {
    items: handoffs.map(presentHandoffSummary),
    pagination: paginate({ page, limit, total }),
  };
}

export async function getHandoff(id, user) {
  const handoff = await Handoff.findOne({ $and: [{ _id: id }, handoffVisibilityFilter(user)] })
    .populate(DETAIL_PEOPLE)
    .lean();
  if (!handoff) throw notFound('Handoff');

  // The snapshot stays as it was. Live values are returned next to it so readers can see what
  // has changed since the handoff.
  const live = await Incident.find({ _id: { $in: handoff.incidentSnapshots.map((s) => s.incidentId) } })
    .select('incidentNumber severity status assigneeId updatedAt')
    .populate('assigneeId', 'name')
    .lean();
  const liveById = new Map(live.map((incident) => [String(incident._id), incident]));
  const continuity =
    handoff.status === DRAFT
      ? await assessHandoff(handoff, refId(handoff.outgoingEngineerId))
      : (handoff.continuity ?? null);

  return {
    ...presentHandoffSummary(handoff),
    createdBy: presentPerson(handoff.createdById),
    createdAt: handoff.createdAt,
    summary: handoff.summary,
    operationalFocus: handoff.operationalFocus,
    blockers: handoff.blockers,
    notes: handoff.notes,
    incidentSnapshots: handoff.incidentSnapshots.map((snapshot) => {
      const current = liveById.get(String(snapshot.incidentId));
      return {
        ...snapshot,
        incidentId: String(snapshot.incidentId),
        current: current
          ? {
              severity: current.severity,
              status: current.status,
              assigneeName: current.assigneeId?.name ?? null,
              updatedAt: current.updatedAt,
            }
          : null,
      };
    }),
    continuity,
    /** Incidents that would move to the incoming engineer if they take over while acknowledging. */
    takeoverIncidents:
      handoff.status === PUBLISHED
        ? handoff.incidentSnapshots
            .map((snapshot) => liveById.get(String(snapshot.incidentId)))
            .filter((incident) => incident && canTakeOver(incident, refId(handoff.outgoingEngineerId)))
            .map((incident) => ({ id: refId(incident), incidentNumber: incident.incidentNumber }))
        : [],
    actionItems: handoff.actionItems.map(presentActionItem),
    acknowledgementNote: handoff.acknowledgementNote,
    completionReason: handoff.completionReason,
    publishedBy: presentPerson(handoff.publishedById),
    acknowledgedBy: presentPerson(handoff.acknowledgedById),
    completedBy: presentPerson(handoff.completedById),
    events: handoff.events
      .map((entry) => ({
        id: refId(entry),
        type: entry.type,
        description: entry.description,
        actor: presentPerson(entry.actorId),
        createdAt: entry.createdAt,
      }))
      .reverse(),
    permissions: describeHandoffPermissions(handoff, user),
  };
}

/* ------------------------------------------------------------------ rules */

function assertShift(startAt, endAt) {
  if (endAt <= startAt) {
    throw badRequest('VALIDATION_ERROR', 'The shift must end after it starts.', [
      { path: 'shiftEndAt', message: 'Must be after the shift start.' },
    ]);
  }
  if (endAt - startAt > MAX_SHIFT_MS) {
    throw badRequest('VALIDATION_ERROR', 'A shift can be at most 7 days long.', [
      { path: 'shiftEndAt', message: 'Must be within 7 days of the shift start.' },
    ]);
  }
}

async function assertEngineers(outgoingId, incomingId) {
  if (String(outgoingId) === String(incomingId)) {
    throw badRequest('SAME_ENGINEER', 'The outgoing and incoming engineers must be different people.', [
      { path: 'incomingEngineerId', message: 'Choose someone other than the outgoing engineer.' },
    ]);
  }
  await assertActiveOperators([outgoingId], 'outgoingEngineerId', 'The outgoing engineer');
  await assertActiveOperators([incomingId], 'incomingEngineerId', 'The incoming engineer');
}

/** Engineers hand off their own shift. Only administrators may prepare one for somebody else. */
function resolveOutgoingEngineer(requestedId, fallbackId, actor) {
  const outgoingId = requestedId ?? String(fallbackId);
  if (outgoingId !== String(fallbackId) && actor.role !== ROLES.ADMIN) {
    throw forbidden('Only administrators can prepare a handoff for another engineer.');
  }
  return outgoingId;
}

/** Work that somebody else has picked up in the meantime stays with them. */
const canTakeOver = (incident, outgoingId) =>
  incident.status !== 'RESOLVED' && (!incident.assigneeId || refId(incident.assigneeId) === outgoingId);

/** Loads a handoff the user may see, or responds as if it does not exist. */
async function loadVisible(id, actor) {
  const handoff = await Handoff.findOne({ $and: [{ _id: id }, handoffVisibilityFilter(actor)] }).lean();
  if (!handoff) throw notFound('Handoff');
  return handoff;
}

async function loadManageableDraft(id, actor) {
  const handoff = await loadVisible(id, actor);
  if (!canManageDraft(handoff, actor)) {
    throw forbidden('Only the author, the outgoing engineer or an administrator can change this handoff.');
  }
  if (handoff.status !== DRAFT) {
    throw conflict('INVALID_TRANSITION', 'This handoff is already published, so it can no longer be changed.');
  }
  return handoff;
}

/**
 * Applies a change only while the handoff still matches `guard`. State and history are written
 * in one atomic document update, so two simultaneous requests cannot both succeed.
 */
async function applyIfUnchanged(guard, update, message, session = null) {
  const result = await Handoff.updateOne(guard, update, { runValidators: true, session });
  if (result.matchedCount === 0) throw conflict('EDIT_CONFLICT', message);
}

const STALE_DRAFT = 'This draft was just changed by someone else. Reload it and try again.';

/* ------------------------------------------------------------------ drafting */

export async function createHandoff(input, actor) {
  const { incidents, actionItems, outgoingEngineerId: requestedId, ...fields } = input;
  const outgoingEngineerId = resolveOutgoingEngineer(requestedId, actor.id, actor);
  assertShift(fields.shiftStartAt, fields.shiftEndAt);
  await assertEngineers(outgoingEngineerId, fields.incomingEngineerId);
  await assertActiveOperators(actionItems.map((item) => item.ownerId), 'actionItems', 'Every action item owner');

  const now = new Date();
  const items = mergeActionItems(actionItems, [], now);
  const handoff = await Handoff.create({
    ...fields,
    outgoingEngineerId,
    createdById: actor.id,
    incidentSnapshots: await buildIncidentSnapshots(incidents, now),
    actionItems: items,
    events: [
      event('DRAFTED', actor, `Drafted with ${plural(incidents.length, 'incident')}`, now),
      ...items.map((item) => event('ACTION_ITEM_CREATED', actor, `Added action: ${item.description}`, now)),
    ],
  });
  return getHandoff(handoff._id, actor);
}

export async function updateHandoff(id, input, actor) {
  const draft = await loadManageableDraft(id, actor);
  const { incidents, actionItems, outgoingEngineerId: requestedId, ...fields } = input;
  const now = new Date();

  const outgoingEngineerId = resolveOutgoingEngineer(requestedId, draft.outgoingEngineerId, actor);
  assertShift(fields.shiftStartAt ?? draft.shiftStartAt, fields.shiftEndAt ?? draft.shiftEndAt);
  await assertEngineers(outgoingEngineerId, fields.incomingEngineerId ?? draft.incomingEngineerId);

  const set = { ...fields, outgoingEngineerId };
  const events = [event('DRAFT_UPDATED', actor, 'Updated the draft', now)];

  if (incidents) set.incidentSnapshots = await buildIncidentSnapshots(incidents, now);
  if (actionItems) {
    await assertActiveOperators(actionItems.map((item) => item.ownerId), 'actionItems', 'Every action item owner');
    set.actionItems = mergeActionItems(actionItems, draft.actionItems, now);
    const known = new Set(draft.actionItems.map((item) => String(item._id)));
    for (const item of set.actionItems) {
      if (!known.has(String(item._id))) {
        events.push(event('ACTION_ITEM_CREATED', actor, `Added action: ${item.description}`, now));
      }
    }
  }

  await applyIfUnchanged(
    { _id: id, status: DRAFT, updatedAt: draft.updatedAt },
    { $set: set, $push: { events: { $each: events } } },
    STALE_DRAFT,
  );
  return getHandoff(id, actor);
}

export async function deleteHandoff(id, actor) {
  await loadManageableDraft(id, actor);
  const { deletedCount } = await Handoff.deleteOne({ _id: id, status: DRAFT });
  if (deletedCount === 0) throw conflict('INVALID_TRANSITION', 'This handoff was just published.');
}

/* ------------------------------------------------------------------ transitions */

export async function publishHandoff(id, actor) {
  const draft = await loadManageableDraft(id, actor);

  const missing = [];
  if (!draft.summary) missing.push({ path: 'summary', message: 'Write a shift summary.' });
  if (draft.incidentSnapshots.length === 0) {
    missing.push({ path: 'incidents', message: 'Select at least one unresolved incident.' });
  }
  if (missing.length) {
    throw badRequest('HANDOFF_INCOMPLETE', 'This handoff is not ready to publish.', missing);
  }
  // People may have been deactivated since the draft was saved.
  await assertEngineers(draft.outgoingEngineerId, draft.incomingEngineerId);
  await assertActiveOperators(
    draft.actionItems.map((item) => item.ownerId),
    'actionItems',
    'Every action item owner',
  );

  // Recapture, so the frozen snapshot describes the moment responsibility was offered.
  const now = new Date();
  const incidentSnapshots = (await buildIncidentSnapshots(draft.incidentSnapshots, now)).map((snapshot) => ({
    ...snapshot,
    investigationContext: snapshot.investigationContext || snapshot.latestNote?.content || '',
  }));

  const continuity = await assessHandoff({ ...draft, incidentSnapshots });

  await applyIfUnchanged(
    { _id: id, status: DRAFT, updatedAt: draft.updatedAt },
    {
      $set: { status: PUBLISHED, incidentSnapshots, continuity, publishedAt: now, publishedById: actor.id },
      $push: {
        events: event('PUBLISHED', actor, `Published with ${plural(incidentSnapshots.length, 'incident snapshot')}`, now),
      },
    },
    STALE_DRAFT,
  );
  return getHandoff(id, actor);
}

/**
 * Assigns the handoff's incidents to the incoming engineer and returns their audit entries.
 * Each update repeats the rule in its filter, so an incident that was resolved or claimed a moment
 * ago is skipped rather than taken away.
 */
async function takeOverIncidents(handoff, actor, { session, onRollback }) {
  const { outgoingEngineerId, incomingEngineerId } = handoff;
  const people = await User.find({ _id: { $in: [outgoingEngineerId, incomingEngineerId] } })
    .select('name')
    .lean();
  const nameOf = (id) => people.find((person) => refId(person) === refId(id))?.name ?? 'Unassigned';

  const activities = [];
  // One at a time, because a MongoDB transaction does not support parallel operations.
  for (const { incidentId } of handoff.incidentSnapshots) {
    const before = await Incident.findOneAndUpdate(
      { _id: incidentId, status: { $ne: 'RESOLVED' }, assigneeId: { $in: [outgoingEngineerId, null] } },
      { $set: { assigneeId: incomingEngineerId } },
      { returnDocument: 'before', session },
    ).lean();
    if (!before) continue;
    onRollback(() =>
      Incident.updateOne(
        { _id: incidentId },
        { $set: { assigneeId: before.assigneeId, updatedAt: before.updatedAt } },
        { timestamps: false },
      ),
    );
    const [from, to] = [nameOf(before.assigneeId), nameOf(incomingEngineerId)];
    activities.push({
      incidentId,
      actorId: actor.id,
      type: 'ASSIGNEE_CHANGED',
      message: `Assigned to ${to} (was ${from}) by accepting the handoff “${handoff.title}”`,
      metadata: { from, to, handoffId: refId(handoff) },
    });
  }
  return activities;
}

export async function acknowledgeHandoff(id, { note, takeOver }, actor) {
  const handoff = await loadVisible(id, actor);
  if (!canAcknowledge(handoff, actor)) {
    throw forbidden('Only the incoming engineer or an administrator can acknowledge this handoff.');
  }
  if (handoff.status !== PUBLISHED) {
    throw handoff.status === DRAFT
      ? conflict('INVALID_TRANSITION', 'This handoff has not been published yet.')
      : conflict('ALREADY_ACKNOWLEDGED', 'This handoff has already been acknowledged.');
  }
  if (takeOver) {
    await assertActiveOperators([handoff.incomingEngineerId], 'takeOver', 'The incoming engineer');
  }

  await runUnitOfWork(async (unit) => {
    const now = new Date();
    const activities = takeOver ? await takeOverIncidents(handoff, actor, unit) : [];
    const taken = activities.length ? ` and took over ${plural(activities.length, 'incident')}` : '';

    await applyIfUnchanged(
      { _id: id, status: PUBLISHED },
      {
        $set: {
          status: ACKNOWLEDGED,
          acknowledgedAt: now,
          acknowledgedById: actor.id,
          acknowledgementNote: note,
        },
        $push: {
          events: event('ACKNOWLEDGED', actor, `Accepted responsibility${taken}${note ? `: ${note}` : ''}`, now),
        },
      },
      'This handoff has already been acknowledged.',
      unit.session,
    );
    if (activities.length === 0) return;

    const { status, acknowledgedAt, acknowledgedById, acknowledgementNote, events, updatedAt } = handoff;
    unit.onRollback(() =>
      Handoff.updateOne(
        { _id: id },
        { $set: { status, acknowledgedAt, acknowledgedById, acknowledgementNote, events, updatedAt } },
        { timestamps: false },
      ),
    );
    await IncidentActivity.insertMany(activities, { session: unit.session ?? undefined });
  });
  return getHandoff(id, actor);
}

export async function completeHandoff(id, { reason }, actor) {
  const handoff = await loadVisible(id, actor);
  if (!canComplete(handoff, actor)) {
    throw forbidden('Only the incoming engineer or an administrator can complete this handoff.');
  }
  if (handoff.status !== ACKNOWLEDGED) {
    throw conflict('INVALID_TRANSITION', 'Only an acknowledged handoff can be completed.');
  }

  const open = openActionItems(handoff).length;
  const isOverride = open > 0;
  if (isOverride && actor.role !== ROLES.ADMIN) {
    throw conflict('ACTIONS_OUTSTANDING', `Finish the ${plural(open, 'open action item')} first.`);
  }
  if (isOverride && reason.length < 10) {
    throw badRequest('REASON_REQUIRED', `This handoff still has ${plural(open, 'open action item')}. Explain why it is being closed.`, [
      { path: 'reason', message: 'Enter at least 10 characters.' },
    ]);
  }

  const now = new Date();
  const guard = { _id: id, status: ACKNOWLEDGED };
  // Holds the rule even if someone reopens an action item between the check above and this write.
  if (!isOverride) guard.actionItems = { $not: { $elemMatch: { status: { $ne: ACTION_STATUS.COMPLETED } } } };

  await applyIfUnchanged(
    guard,
    {
      $set: { status: COMPLETED, completedAt: now, completedById: actor.id, completionReason: reason },
      $push: {
        events: event(
          'COMPLETED',
          actor,
          isOverride
            ? `Closed with ${plural(open, 'open action item')}: ${reason}`
            : `Completed${reason ? `: ${reason}` : ' with all action items done'}`,
          now,
        ),
      },
    },
    'This handoff was just changed by someone else. Reload it and try again.',
  );
  return getHandoff(id, actor);
}

export async function updateActionItem(id, actionItemId, { status }, actor) {
  const handoff = await loadVisible(id, actor);
  const item = handoff.actionItems.find((candidate) => String(candidate._id) === actionItemId);
  if (!item) throw notFound('Action item');
  if (!canUpdateActionItem(handoff, item, actor)) {
    throw forbidden('Only the action owner, the incoming engineer or an administrator can update this item.');
  }
  if (handoff.status !== ACKNOWLEDGED) {
    throw conflict(
      'INVALID_TRANSITION',
      handoff.status === COMPLETED
        ? 'This handoff is completed, so its action items are final.'
        : 'Action items can be updated once the handoff has been acknowledged.',
    );
  }
  if (item.status === status) return getHandoff(id, actor);

  const now = new Date();
  await applyIfUnchanged(
    {
      _id: id,
      status: ACKNOWLEDGED,
      actionItems: { $elemMatch: { _id: new mongoose.Types.ObjectId(actionItemId), status: item.status } },
    },
    {
      $set: {
        'actionItems.$.status': status,
        'actionItems.$.completedAt': status === ACTION_STATUS.COMPLETED ? now : null,
      },
      $push: {
        events: event(
          'ACTION_ITEM_UPDATED',
          actor,
          `Moved “${item.description}” from ${item.status} to ${status}`,
          now,
        ),
      },
    },
    'This action item was just changed by someone else. Reload and try again.',
  );
  return getHandoff(id, actor);
}
