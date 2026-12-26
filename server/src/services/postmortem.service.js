import { runUnitOfWork } from '../config/database.js';
import { OPERATOR_ROLES, POSTMORTEM_STATUS } from '../config/constants.js';
import { Incident } from '../models/Incident.js';
import { IncidentActivity } from '../models/IncidentActivity.js';
import { Postmortem } from '../models/Postmortem.js';
import { mergeActionItems } from '../utils/actionItems.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { presentActionItem, presentPerson, refId } from '../utils/present.js';
import { assertActiveOperators } from './user.service.js';

const REQUIRED_TO_COMPLETE = {
  impact: 'Impact',
  rootCause: 'Root cause',
  resolution: 'Resolution',
  lessonsLearned: 'Lessons learned',
};

async function findPostmortem(filter, user) {
  const postmortem = await Postmortem.findOne(filter)
    .populate('authorId', 'name')
    .populate('actionItems.ownerId', 'name')
    .populate('incidentId', 'incidentNumber title severity status resolvedAt createdAt')
    .lean();
  if (!postmortem) throw notFound('Postmortem');

  const incident = postmortem.incidentId;
  return {
    id: refId(postmortem),
    incident: {
      id: refId(incident),
      incidentNumber: incident.incidentNumber,
      title: incident.title,
      severity: incident.severity,
      status: incident.status,
      createdAt: incident.createdAt,
      resolvedAt: incident.resolvedAt,
    },
    status: postmortem.status,
    summary: postmortem.summary,
    impact: postmortem.impact,
    rootCause: postmortem.rootCause,
    resolution: postmortem.resolution,
    lessonsLearned: postmortem.lessonsLearned,
    actionItems: postmortem.actionItems.map(presentActionItem),
    author: presentPerson(postmortem.authorId),
    createdAt: postmortem.createdAt,
    updatedAt: postmortem.updatedAt,
    permissions: { canEdit: OPERATOR_ROLES.includes(user.role) },
  };
}

export async function getPostmortemForIncident(incidentId, user) {
  if (!(await Incident.exists({ _id: incidentId }))) throw notFound('Incident');
  return findPostmortem({ incidentId }, user);
}

function assertCompletable(postmortem, incident) {
  if (postmortem.status !== POSTMORTEM_STATUS.COMPLETED) return;
  if (incident.status !== 'RESOLVED') {
    throw conflict('INCIDENT_NOT_RESOLVED', 'A postmortem can only be completed once its incident is resolved.');
  }
  const missing = Object.entries(REQUIRED_TO_COMPLETE).filter(([field]) => !postmortem[field]);
  if (missing.length) {
    throw badRequest(
      'POSTMORTEM_INCOMPLETE',
      'Fill in every section before completing the postmortem.',
      missing.map(([path, label]) => ({ path, message: `${label} is required to complete.` })),
    );
  }
}

/** An item that keeps its owner stays valid even if that person has been deactivated since. */
function assertOwners(items, stored = []) {
  const ownerById = new Map(stored.map((item) => [String(item._id), String(item.ownerId)]));
  const assigned = items.filter((item) => !item.id || ownerById.get(item.id) !== item.ownerId);
  return assertActiveOperators(assigned.map((item) => item.ownerId), 'actionItems', 'Every new follow-up owner');
}

export async function createPostmortem(incidentId, { actionItems, ...input }, actor) {
  const incident = await Incident.findById(incidentId).select('status').lean();
  if (!incident) throw notFound('Incident');
  if (incident.status !== 'RESOLVED') {
    throw conflict('INCIDENT_NOT_RESOLVED', 'A postmortem can only be written for a resolved incident.');
  }
  if (await Postmortem.exists({ incidentId })) {
    throw conflict('DUPLICATE', 'This incident already has a postmortem.');
  }
  assertCompletable(input, incident);
  await assertOwners(actionItems);

  await runUnitOfWork(async ({ session, onRollback }) => {
    const postmortem = new Postmortem({
      ...input,
      incidentId,
      authorId: actor.id,
      actionItems: mergeActionItems(actionItems),
    });
    // The unique index still rejects a duplicate created between the check above and this write.
    await postmortem.save({ session });
    onRollback(() => Postmortem.deleteOne({ _id: postmortem._id }));
    await recordActivity(incidentId, actor, 'POSTMORTEM_CREATED', postmortem.status, session);
  });
  return findPostmortem({ incidentId }, actor);
}

function recordActivity(incidentId, actor, type, status, session) {
  const verb = type === 'POSTMORTEM_CREATED' ? 'Created' : 'Updated';
  return new IncidentActivity({
    incidentId,
    actorId: actor.id,
    type,
    message: `${verb} the postmortem (${status.toLowerCase()})`,
    metadata: { status },
  }).save({ session });
}

export async function updatePostmortem(id, { actionItems, ...changes }, actor) {
  const before = await Postmortem.findById(id).lean();
  if (!before) throw notFound('Postmortem');
  const incident = await Incident.findById(before.incidentId).select('status').lean();
  assertCompletable({ ...before, ...changes }, incident);

  const set = { ...changes };
  if (actionItems) {
    await assertOwners(actionItems, before.actionItems);
    set.actionItems = mergeActionItems(actionItems, before.actionItems);
  }

  await runUnitOfWork(async ({ session, onRollback }) => {
    const { matchedCount } = await Postmortem.updateOne(
      { _id: id, updatedAt: before.updatedAt },
      { $set: set },
      { runValidators: true, session },
    );
    if (matchedCount === 0) {
      throw conflict('EDIT_CONFLICT', 'Someone else just updated this postmortem. Reload it and try again.');
    }
    onRollback(() => {
      const previous = Object.fromEntries(Object.keys(set).map((key) => [key, before[key]]));
      return Postmortem.updateOne(
        { _id: id },
        { $set: { ...previous, updatedAt: before.updatedAt } },
        { timestamps: false },
      );
    });
    await recordActivity(before.incidentId, actor, 'POSTMORTEM_UPDATED', set.status ?? before.status, session);
  });
  return findPostmortem({ _id: id }, actor);
}
