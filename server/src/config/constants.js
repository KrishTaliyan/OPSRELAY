import { env } from './env.js';

export const ROLES = Object.freeze({ ADMIN: 'ADMIN', ENGINEER: 'ENGINEER', VIEWER: 'VIEWER' });
/** Roles that can own operational work: incidents, handoffs and action items. */
export const OPERATOR_ROLES = Object.freeze([ROLES.ADMIN, ROLES.ENGINEER]);

/** Accounts whose sign-in details are shown to visitors when DEMO_PASSWORD is set. Never an administrator. */
export const DEMO_EMAILS = Object.freeze(['viewer@opsrelay.local', 'engineer1@opsrelay.local']);

export const ENVIRONMENTS = Object.freeze(['DEVELOPMENT', 'STAGING', 'PRODUCTION']);
/** Ordered from most to least urgent. Sorting by severity relies on this order. */
export const SEVERITIES = Object.freeze(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']);

/** Ordered lifecycle: each status may only advance to the next one. */
export const INCIDENT_STATUSES = Object.freeze([
  'OPEN',
  'ACKNOWLEDGED',
  'INVESTIGATING',
  'MONITORING',
  'RESOLVED',
]);

export const COMMENT_TYPES = Object.freeze(['COMMENT', 'INVESTIGATION']);

export const HANDOFF_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  ACKNOWLEDGED: 'ACKNOWLEDGED',
  COMPLETED: 'COMPLETED',
});

export const ACTION_STATUS = Object.freeze({
  PENDING: 'PENDING',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
});

export const POSTMORTEM_STATUS = Object.freeze({ DRAFT: 'DRAFT', COMPLETED: 'COMPLETED' });

/** Demonstration policies, configurable through the environment. Not an industry standard. */
export const SLA_TARGET_MINUTES = Object.freeze({
  CRITICAL: env.SLA_CRITICAL_MINUTES,
  HIGH: env.SLA_HIGH_MINUTES,
  MEDIUM: env.SLA_MEDIUM_MINUTES,
  LOW: env.SLA_LOW_MINUTES,
});

/** An active incident is "at risk" once this share of its target (or less) remains. */
export const SLA_AT_RISK_RATIO = 0.2;
