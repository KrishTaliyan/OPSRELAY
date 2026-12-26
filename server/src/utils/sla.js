import { SLA_AT_RISK_RATIO, SLA_TARGET_MINUTES } from '../config/constants.js';

const MS_PER_MINUTE = 60_000;

export const SLA_STATES = Object.freeze(['ON_TRACK', 'AT_RISK', 'BREACHED', 'MET']);

/** The SLA values stored on a new incident. They never change afterwards. */
export function createSlaSnapshot(severity, createdAt) {
  const slaTargetMinutes = SLA_TARGET_MINUTES[severity];
  return {
    slaTargetMinutes,
    slaDeadlineAt: new Date(createdAt.getTime() + slaTargetMinutes * MS_PER_MINUTE),
  };
}

/**
 * Derives the current SLA state. It depends on the clock, so it is computed on read, never stored.
 *
 * Active incidents:   more than 20% of the target left -> ON_TRACK
 *                     20% or less, but some time left  -> AT_RISK
 *                     deadline reached or passed       -> BREACHED
 * Resolved incidents: resolvedAt <= deadline -> MET, otherwise BREACHED
 */
export function evaluateSla({ slaTargetMinutes, slaDeadlineAt, resolvedAt }, now = new Date()) {
  const deadline = new Date(slaDeadlineAt).getTime();
  const isResolved = Boolean(resolvedAt);
  const measuredAt = isResolved ? new Date(resolvedAt).getTime() : now.getTime();
  const remainingMs = deadline - measuredAt;

  let state;
  if (isResolved) state = remainingMs >= 0 ? 'MET' : 'BREACHED';
  else if (remainingMs <= 0) state = 'BREACHED';
  else if (remainingMs <= slaTargetMinutes * MS_PER_MINUTE * SLA_AT_RISK_RATIO) state = 'AT_RISK';
  else state = 'ON_TRACK';

  return {
    state,
    isResolved,
    targetMinutes: slaTargetMinutes,
    deadlineAt: slaDeadlineAt,
    // Positive: time left (or to spare at resolution). Negative: time overdue.
    remainingMs,
    evaluatedAt: now,
  };
}

/** The same rules as evaluateSla, expressed as a MongoDB filter so lists can be filtered in the database. */
export function slaStateFilter(state, now = new Date()) {
  const active = { status: { $ne: 'RESOLVED' } };
  const atRiskWindowMs = { $multiply: ['$slaTargetMinutes', MS_PER_MINUTE * SLA_AT_RISK_RATIO] };
  const remainingMs = { $subtract: ['$slaDeadlineAt', now] };

  switch (state) {
    case 'BREACHED':
      return {
        $or: [
          { ...active, slaDeadlineAt: { $lte: now } },
          { status: 'RESOLVED', $expr: { $gt: ['$resolvedAt', '$slaDeadlineAt'] } },
        ],
      };
    case 'AT_RISK':
      return { ...active, slaDeadlineAt: { $gt: now }, $expr: { $lte: [remainingMs, atRiskWindowMs] } };
    case 'ON_TRACK':
      return { ...active, slaDeadlineAt: { $gt: now }, $expr: { $gt: [remainingMs, atRiskWindowMs] } };
    case 'MET':
      return { status: 'RESOLVED', $expr: { $lte: ['$resolvedAt', '$slaDeadlineAt'] } };
    default:
      throw new Error(`Unknown SLA state: ${state}`);
  }
}
