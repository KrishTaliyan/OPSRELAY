import { INCIDENT_STATUSES, OPERATOR_ROLES, ROLES } from '../config/constants.js';
import { refId } from '../utils/present.js';

/**
 * What `user` may do with this incident right now. The same answer is enforced by the
 * service and returned to the client, so buttons and API rules cannot drift apart.
 */
export function describeIncidentPermissions(incident, user, hasPostmortem = false) {
  const isAdmin = user.role === ROLES.ADMIN;
  const isOperator = OPERATOR_ROLES.includes(user.role);
  const isResolved = incident.status === 'RESOLVED';
  const assigneeId = refId(incident.assigneeId);

  return {
    canEdit: isOperator && !isResolved,
    canEditScope: isAdmin && !isResolved,
    canComment: isOperator,
    // Engineers can always claim an incident. Handing it to someone else needs a stake in it.
    canClaim: isOperator && !isResolved && assigneeId !== user.id,
    canReassign:
      isOperator &&
      !isResolved &&
      (isAdmin || !assigneeId || assigneeId === user.id || refId(incident.reporterId) === user.id),
    nextStatus: isOperator
      ? (INCIDENT_STATUSES[INCIDENT_STATUSES.indexOf(incident.status) + 1] ?? null)
      : null,
    canCorrectStatus: isAdmin,
    canCreatePostmortem: isOperator && isResolved && !hasPostmortem,
  };
}
