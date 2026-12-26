import mongoose from 'mongoose';
import { ACTION_STATUS, HANDOFF_STATUS, OPERATOR_ROLES, ROLES } from '../config/constants.js';
import { refId } from '../utils/present.js';

const { DRAFT, PUBLISHED, ACKNOWLEDGED } = HANDOFF_STATUS;

/** Drafts are private to their author, the outgoing engineer and administrators. */
export function handoffVisibilityFilter(user) {
  if (user.role === ROLES.ADMIN) return {};
  if (user.role === ROLES.VIEWER) return { status: { $ne: DRAFT } };
  const userId = new mongoose.Types.ObjectId(user.id);
  return {
    $or: [{ status: { $ne: DRAFT } }, { createdById: userId }, { outgoingEngineerId: userId }],
  };
}

const isOperator = (user) => OPERATOR_ROLES.includes(user.role);

export function canManageDraft(handoff, user) {
  if (!isOperator(user)) return false;
  return (
    user.role === ROLES.ADMIN ||
    refId(handoff.createdById) === user.id ||
    refId(handoff.outgoingEngineerId) === user.id
  );
}

/**
 * The incoming engineer accepts responsibility; an administrator may do so on their behalf.
 * The outgoing engineer never can, even as an administrator: a handoff needs two people.
 */
export function canAcknowledge(handoff, user) {
  if (!isOperator(user) || refId(handoff.outgoingEngineerId) === user.id) return false;
  return user.role === ROLES.ADMIN || refId(handoff.incomingEngineerId) === user.id;
}

export function canUpdateActionItem(handoff, item, user) {
  if (!isOperator(user)) return false;
  return (
    user.role === ROLES.ADMIN ||
    refId(handoff.incomingEngineerId) === user.id ||
    refId(item.ownerId) === user.id
  );
}

export const canComplete = (handoff, user) =>
  isOperator(user) && (user.role === ROLES.ADMIN || refId(handoff.incomingEngineerId) === user.id);

export const openActionItems = (handoff) =>
  handoff.actionItems.filter((item) => item.status !== ACTION_STATUS.COMPLETED);

export function describeHandoffPermissions(handoff, user) {
  const { status } = handoff;
  const allDone = openActionItems(handoff).length === 0;
  const mayComplete = status === ACKNOWLEDGED && canComplete(handoff, user);
  return {
    canEdit: status === DRAFT && canManageDraft(handoff, user),
    canAcknowledge: status === PUBLISHED && canAcknowledge(handoff, user),
    canComplete: mayComplete && (allDone || user.role === ROLES.ADMIN),
    // An administrator closing a handoff with open work must say why.
    completionNeedsReason: mayComplete && !allDone,
    updatableActionItemIds:
      status === ACKNOWLEDGED
        ? handoff.actionItems.filter((item) => canUpdateActionItem(handoff, item, user)).map(refId)
        : [],
  };
}
