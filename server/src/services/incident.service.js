import mongoose from 'mongoose';
import { runUnitOfWork } from '../config/database.js';
import { INCIDENT_STATUSES, POSTMORTEM_STATUS, SEVERITIES } from '../config/constants.js';
import { nextSequence } from '../models/Counter.js';
import { Handoff } from '../models/Handoff.js';
import { Incident } from '../models/Incident.js';
import { IncidentActivity } from '../models/IncidentActivity.js';
import { IncidentComment } from '../models/IncidentComment.js';
import { Postmortem } from '../models/Postmortem.js';
import { Runbook } from '../models/Runbook.js';
import { Service } from '../models/Service.js';
import { User } from '../models/User.js';
import { toCsv } from '../utils/csv.js';
import { badRequest, conflict, forbidden, invalidReference, notFound } from '../utils/errors.js';
import { paginate, toSearchRegex } from '../utils/http.js';
import { presentIncident, presentPerson, refId } from '../utils/present.js';
import { createSlaSnapshot, slaStateFilter } from '../utils/sla.js';
import { handoffVisibilityFilter } from './handoff.policy.js';
import { describeIncidentPermissions } from './incident.policy.js';
import { assertActiveOperators } from './user.service.js';

const POPULATE = [
  { path: 'serviceId', select: 'name slug isActive' },
  { path: 'reporterId', select: 'name' },
  { path: 'assigneeId', select: 'name' },
];

/* ------------------------------------------------------------------ queries */

function buildFilter({ search, severity, status, serviceId, environment, assigneeId, sla }) {
  // Conditions are combined with $and because the SLA filter brings its own status and $or clauses.
  const all = [];
  if (severity) all.push({ severity });
  if (status) all.push({ status: status === 'ACTIVE' ? { $ne: 'RESOLVED' } : status });
  if (serviceId) all.push({ serviceId: new mongoose.Types.ObjectId(serviceId) });
  if (environment) all.push({ environment });
  if (assigneeId) {
    all.push({
      assigneeId: assigneeId === 'unassigned' ? null : new mongoose.Types.ObjectId(assigneeId),
    });
  }
  if (sla) all.push(slaStateFilter(sla));
  if (search) {
    const pattern = toSearchRegex(search);
    all.push({ $or: [{ incidentNumber: pattern }, { title: pattern }, { tags: pattern }] });
  }
  return all.length ? { $and: all } : {};
}

/** Matching incidents in the requested order. The list and the CSV file share it, so they always agree. */
async function findIncidents(filter, { sortBy, sortOrder, skip = 0, limit }) {
  const direction = sortOrder === 'asc' ? 1 : -1;

  // Severity and status sort by meaning, not alphabetically. "Descending" puts the most severe first.
  const ranks = {
    severity: { $multiply: [-1, { $indexOfArray: [SEVERITIES, '$severity'] }] },
    status: { $indexOfArray: [INCIDENT_STATUSES, '$status'] },
  };
  const sortKey = ranks[sortBy] ? 'sortRank' : sortBy;

  const documents = await Incident.aggregate([
    { $match: filter },
    ...(ranks[sortBy] ? [{ $addFields: { sortRank: ranks[sortBy] } }] : []),
    // _id breaks ties so pages never repeat or skip rows.
    { $sort: { [sortKey]: direction, _id: direction } },
    { $skip: skip },
    { $limit: limit },
  ]);
  await Incident.populate(documents, POPULATE);

  const now = new Date();
  return documents.map((incident) => presentIncident(incident, now));
}

export async function listIncidents(query) {
  const { page, limit, sortBy, sortOrder } = query;
  const filter = buildFilter(query);
  const [items, total] = await Promise.all([
    findIncidents(filter, { sortBy, sortOrder, skip: (page - 1) * limit, limit }),
    Incident.countDocuments(filter),
  ]);
  return { items, pagination: paginate({ page, limit, total }) };
}

const EXPORT_LIMIT = 5000;

/** AT_RISK becomes "At risk", as the interface shows it. */
const toLabel = (value) => value[0] + value.slice(1).toLowerCase().replaceAll('_', ' ');
/** Without the T and the Z, spreadsheets recognise it as a date. */
const toUtcTime = (date) => date.toISOString().slice(0, 19).replace('T', ' ');

/** Only what every role can already see in the list. */
const EXPORT_COLUMNS = [
  ['ID', (incident) => incident.incidentNumber],
  ['Title', (incident) => incident.title],
  ['Severity', (incident) => toLabel(incident.severity)],
  ['Status', (incident) => toLabel(incident.status)],
  ['SLA', (incident) => toLabel(incident.sla.state)],
  ['SLA deadline (UTC)', (incident) => toUtcTime(incident.sla.deadlineAt)],
  ['Service', (incident) => incident.service?.name],
  ['Environment', (incident) => toLabel(incident.environment)],
  ['Assignee', (incident) => incident.assignee?.name ?? 'Unassigned'],
  ['Created (UTC)', (incident) => toUtcTime(incident.createdAt)],
  ['Updated (UTC)', (incident) => toUtcTime(incident.updatedAt)],
];

/** Every matching incident as CSV. Refuses a selection that is too large rather than cutting it short. */
export async function exportIncidents({ sortBy, sortOrder, ...filters }) {
  const incidents = await findIncidents(buildFilter(filters), { sortBy, sortOrder, limit: EXPORT_LIMIT + 1 });
  if (incidents.length > EXPORT_LIMIT) {
    throw badRequest(
      'EXPORT_TOO_LARGE',
      `A download can hold at most ${EXPORT_LIMIT} incidents. Narrow the filters and try again.`,
    );
  }
  return toCsv(EXPORT_COLUMNS, incidents);
}

export async function getIncident(id, user) {
  const incident = await Incident.findById(id).populate(POPULATE).lean();
  if (!incident) throw notFound('Incident');

  const [postmortem, runbooks, handoffs] = await Promise.all([
    Postmortem.findOne({ incidentId: id }).select('status updatedAt').lean(),
    Runbook.find({ serviceId: refId(incident.serviceId) }).select('title description').sort({ title: 1 }).lean(),
    Handoff.find({ $and: [{ 'incidentSnapshots.incidentId': incident._id }, handoffVisibilityFilter(user)] })
      .select('title status shiftStartAt shiftEndAt outgoingEngineerId incomingEngineerId')
      .populate([
        { path: 'outgoingEngineerId', select: 'name' },
        { path: 'incomingEngineerId', select: 'name' },
      ])
      .sort({ shiftEndAt: -1 })
      .limit(10)
      .lean(),
  ]);

  return {
    ...presentIncident(incident),
    postmortem: postmortem && {
      id: refId(postmortem),
      status: postmortem.status,
      updatedAt: postmortem.updatedAt,
    },
    relatedRunbooks: runbooks.map((runbook) => ({
      id: refId(runbook),
      title: runbook.title,
      description: runbook.description,
    })),
    relatedHandoffs: handoffs.map((handoff) => ({
      id: refId(handoff),
      title: handoff.title,
      status: handoff.status,
      shiftStartAt: handoff.shiftStartAt,
      shiftEndAt: handoff.shiftEndAt,
      outgoingEngineer: presentPerson(handoff.outgoingEngineerId),
      incomingEngineer: presentPerson(handoff.incomingEngineerId),
    })),
    permissions: describeIncidentPermissions(incident, user, Boolean(postmortem)),
  };
}

async function assertIncidentExists(id) {
  if (!(await Incident.exists({ _id: id }))) throw notFound('Incident');
}

export async function listActivities(incidentId, { page, limit }) {
  await assertIncidentExists(incidentId);
  const [items, total] = await Promise.all([
    IncidentActivity.find({ incidentId })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('actorId', 'name')
      .lean(),
    IncidentActivity.countDocuments({ incidentId }),
  ]);
  return {
    items: items.map((activity) => ({
      id: refId(activity),
      type: activity.type,
      message: activity.message,
      metadata: activity.metadata ?? {},
      actor: presentPerson(activity.actorId),
      createdAt: activity.createdAt,
    })),
    pagination: paginate({ page, limit, total }),
  };
}

const presentComment = (comment) => ({
  id: refId(comment),
  type: comment.type,
  content: comment.content,
  author: presentPerson(comment.authorId),
  createdAt: comment.createdAt,
});

export async function listComments(incidentId, { page, limit }) {
  await assertIncidentExists(incidentId);
  const [items, total] = await Promise.all([
    IncidentComment.find({ incidentId })
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('authorId', 'name')
      .lean(),
    IncidentComment.countDocuments({ incidentId }),
  ]);
  return { items: items.map(presentComment), pagination: paginate({ page, limit, total }) };
}

/* ------------------------------------------------------------------ commands */

async function assertActiveService(serviceId) {
  const service = await Service.findById(serviceId).select('isActive').lean();
  if (!service) throw invalidReference('serviceId', 'The selected service does not exist.');
  if (!service.isActive) {
    throw invalidReference('serviceId', 'This service is retired and cannot receive incidents.');
  }
}

const recordActivities = (activities, session) =>
  IncidentActivity.insertMany(activities, { session: session ?? undefined });

export async function createIncident(input, actor) {
  await Promise.all([
    assertActiveService(input.serviceId),
    input.assigneeId && assertActiveOperators([input.assigneeId], 'assigneeId', 'The assignee'),
  ]);

  const createdAt = new Date();
  const year = createdAt.getUTCFullYear();
  // Reserved outside the transaction: a failed create may leave a gap, but never a duplicate.
  const sequence = await nextSequence(`incident-${year}`);

  const incidentId = await runUnitOfWork(async ({ session, onRollback }) => {
    const incident = new Incident({
      ...input,
      incidentNumber: `OPS-${year}-${String(sequence).padStart(4, '0')}`,
      reporterId: actor.id,
      createdAt,
      ...createSlaSnapshot(input.severity, createdAt),
    });
    await incident.save({ session });
    onRollback(() => Incident.deleteOne({ _id: incident._id }));

    await recordActivities(
      [
        {
          incidentId: incident._id,
          actorId: actor.id,
          type: 'CREATED',
          message: `Reported a ${input.severity.toLowerCase()} severity incident`,
          metadata: { severity: input.severity, slaTargetMinutes: incident.slaTargetMinutes },
        },
      ],
      session,
    );
    return incident._id;
  });
  return getIncident(incidentId, actor);
}

/**
 * Applies `set` only if the incident is unchanged since it was read, then records the audit
 * entries in the same unit of work.
 */
async function saveWithAudit({ before, set, activities, session, onRollback }) {
  const updated = await Incident.findOneAndUpdate(
    { _id: before._id, status: before.status, updatedAt: before.updatedAt },
    { $set: set },
    { returnDocument: 'after', runValidators: true, session },
  ).lean();
  if (!updated) {
    throw conflict('EDIT_CONFLICT', 'Someone else just updated this incident. Reload it and try again.');
  }
  onRollback(() => {
    const previous = Object.fromEntries(Object.keys(set).map((key) => [key, before[key]]));
    return Incident.updateOne(
      { _id: before._id },
      { $set: { ...previous, updatedAt: before.updatedAt } },
      { timestamps: false },
    );
  });
  await recordActivities(
    activities.map((activity) => ({ ...activity, incidentId: before._id })),
    session,
  );
}

const isSameValue = (a, b) =>
  Array.isArray(a) ? JSON.stringify(a) === JSON.stringify(b) : String(a ?? '') === String(b ?? '');

const FIELD_LABELS = {
  title: 'title',
  description: 'description',
  serviceId: 'affected service',
  environment: 'environment',
  impactDescription: 'impact',
  tags: 'tags',
};

async function describeAssigneeChange(before, assigneeId) {
  const ids = [before.assigneeId, assigneeId].filter(Boolean);
  const users = await User.find({ _id: { $in: ids } }).select('name').lean();
  const nameOf = (id) => users.find((user) => String(user._id) === String(id))?.name ?? 'Unassigned';
  const [from, to] = [nameOf(before.assigneeId), nameOf(assigneeId)];
  return {
    type: 'ASSIGNEE_CHANGED',
    message: assigneeId ? `Assigned to ${to} (was ${from})` : `Removed ${from} as assignee`,
    metadata: { from, to },
  };
}

export async function updateIncident(id, input, actor) {
  await runUnitOfWork(async ({ session, onRollback }) => {
    const before = await Incident.findById(id).session(session).lean();
    if (!before) throw notFound('Incident');
    if (before.status === 'RESOLVED') {
      throw conflict('INCIDENT_RESOLVED', 'Resolved incidents are read-only. Reopen it to make changes.');
    }

    const changes = Object.fromEntries(
      Object.entries(input).filter(([key, value]) => !isSameValue(value, before[key])),
    );
    if (Object.keys(changes).length === 0) return;

    const permissions = describeIncidentPermissions(before, actor);
    if (('serviceId' in changes || 'environment' in changes) && !permissions.canEditScope) {
      throw forbidden('Only administrators can change the affected service or environment.');
    }
    if ('assigneeId' in changes) {
      if (!permissions.canReassign && changes.assigneeId !== actor.id) {
        throw forbidden(
          'You can claim this incident, but only its assignee, its reporter or an administrator can assign it to someone else.',
        );
      }
      if (changes.assigneeId) {
        await assertActiveOperators([changes.assigneeId], 'assigneeId', 'The assignee');
      }
    }
    if ('serviceId' in changes) await assertActiveService(changes.serviceId);

    const activities = [];
    if ('severity' in changes) {
      activities.push({
        type: 'SEVERITY_CHANGED',
        message: `Severity changed from ${before.severity} to ${changes.severity}. The original SLA deadline is unchanged.`,
        metadata: { from: before.severity, to: changes.severity },
      });
    }
    if ('assigneeId' in changes) activities.push(await describeAssigneeChange(before, changes.assigneeId));

    const edited = Object.keys(changes).filter((key) => FIELD_LABELS[key]);
    if (edited.length) {
      activities.push({
        type: 'DETAILS_UPDATED',
        message: `Updated ${edited.map((key) => FIELD_LABELS[key]).join(', ')}`,
        metadata: { fields: edited },
      });
    }

    await saveWithAudit({
      before,
      set: changes,
      activities: activities.map((activity) => ({ ...activity, actorId: actor.id })),
      session,
      onRollback,
    });
  });
  return getIncident(id, actor);
}

/** Keeps the lifecycle timestamps consistent with the status being entered. */
function lifecycleTimestamps(before, status, now) {
  return {
    status,
    acknowledgedAt: status === 'OPEN' ? null : (before.acknowledgedAt ?? now),
    resolvedAt: status === 'RESOLVED' ? now : null,
  };
}

export async function changeIncidentStatus(id, { status, note, correction, reason }, actor) {
  await runUnitOfWork(async ({ session, onRollback }) => {
    const before = await Incident.findById(id).session(session).lean();
    if (!before) throw notFound('Incident');

    const permissions = describeIncidentPermissions(before, actor);
    if (correction && !permissions.canCorrectStatus) {
      throw forbidden('Only administrators can correct an incident status.');
    }
    if (before.status === status) {
      throw conflict('INVALID_TRANSITION', `This incident is already ${status.toLowerCase()}.`);
    }
    const expected = INCIDENT_STATUSES[INCIDENT_STATUSES.indexOf(before.status) + 1];
    if (!correction && status !== expected) {
      throw conflict(
        'INVALID_TRANSITION',
        expected
          ? `An incident that is ${before.status} can only move to ${expected}.`
          : 'This incident is resolved. An administrator can reopen it with a recorded correction.',
        [{ path: 'status', message: `Expected ${expected ?? 'no further status'}.` }],
      );
    }

    // A completed postmortem describes a resolved incident, so reopening returns it to draft.
    if (before.status === 'RESOLVED') {
      const reopened = await Postmortem.findOneAndUpdate(
        { incidentId: before._id, status: POSTMORTEM_STATUS.COMPLETED },
        { $set: { status: POSTMORTEM_STATUS.DRAFT } },
        { session },
      ).lean();
      if (reopened) {
        onRollback(() =>
          Postmortem.updateOne({ _id: reopened._id }, { $set: { status: POSTMORTEM_STATUS.COMPLETED } }),
        );
      }
    }

    const type = correction
      ? 'STATUS_CORRECTED'
      : ({ ACKNOWLEDGED: 'ACKNOWLEDGED', RESOLVED: 'RESOLVED' }[status] ?? 'STATUS_CHANGED');
    const summary = correction
      ? `Corrected status from ${before.status} to ${status}: ${reason}`
      : `Status changed from ${before.status} to ${status}${note ? `: ${note}` : ''}`;

    await saveWithAudit({
      before,
      set: lifecycleTimestamps(before, status, new Date()),
      activities: [
        {
          actorId: actor.id,
          type,
          message: summary,
          metadata: { from: before.status, to: status, ...(reason && { reason }), ...(note && { note }) },
        },
      ],
      session,
      onRollback,
    });
  });
  return getIncident(id, actor);
}

export async function addComment(incidentId, { content, type }, actor) {
  const commentId = await runUnitOfWork(async ({ session, onRollback }) => {
    // Touching the incident keeps "last updated" honest and confirms that it exists.
    const before = await Incident.findOneAndUpdate(
      { _id: incidentId },
      { $set: { updatedAt: new Date() } },
      { returnDocument: 'before', session },
    ).lean();
    if (!before) throw notFound('Incident');
    onRollback(() =>
      Incident.updateOne(
        { _id: incidentId },
        { $set: { updatedAt: before.updatedAt } },
        { timestamps: false },
      ),
    );

    const comment = new IncidentComment({ incidentId, authorId: actor.id, content, type });
    await comment.save({ session });
    onRollback(() => IncidentComment.deleteOne({ _id: comment._id }));

    const isNote = type === 'INVESTIGATION';
    await recordActivities(
      [
        {
          incidentId,
          actorId: actor.id,
          type: isNote ? 'INVESTIGATION_NOTE_ADDED' : 'COMMENT_ADDED',
          message: isNote ? 'Added an investigation note' : 'Added a comment',
          metadata: { commentId: comment._id },
        },
      ],
      session,
    );
    return comment._id;
  });
  return presentComment(await IncidentComment.findById(commentId).populate('authorId', 'name').lean());
}
