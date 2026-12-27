import { z } from 'zod';
import {
  COMMENT_TYPES,
  ENVIRONMENTS,
  HANDOFF_STATUS,
  INCIDENT_STATUSES,
  POSTMORTEM_STATUS,
  ROLES,
  SEVERITIES,
} from '../config/constants.js';
import { SLA_STATES } from '../utils/sla.js';
import {
  actionItemInput,
  actionStatus,
  atLeastOneField,
  dateTime,
  objectId,
  optionalFilter,
  optionalText,
  pagination,
  requiredText,
  search,
  searchText,
} from './common.js';

// Bodies use strictObject: unknown keys are rejected, never silently stored or ignored.

/* ------------------------------------------------------------------ auth and users */

const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address.'));

export const loginBody = z.strictObject({
  email,
  password: z.string({ error: 'Password is required.' }).min(1, 'Password is required.').max(200),
});

const role = z.enum(Object.values(ROLES));

// bcrypt only reads the first 72 bytes, so longer passwords would be silently truncated.
const newPassword = z
  .string({ error: 'Password is required.' })
  .min(10, 'Password must be at least 10 characters.')
  .refine((value) => Buffer.byteLength(value) <= 72, 'Password must be 72 bytes or fewer.');

export const changePasswordBody = z
  .strictObject({
    currentPassword: z.string({ error: 'Password is required.' }).min(1, 'Password is required.').max(200),
    newPassword,
  })
  .refine((body) => body.currentPassword !== body.newPassword, {
    path: ['newPassword'],
    message: 'Choose a password that is different from the current one.',
  });

export const resetPasswordBody = z.strictObject({ password: newPassword });

export const createUserBody = z.strictObject({
  name: requiredText('Name', 80, 2),
  email,
  password: newPassword,
  role,
});

/** Without a role: whoever signs up is a viewer. */
export const signUpBody = createUserBody.omit({ role: true });

export const updateUserBody = atLeastOneField(
  z.strictObject({ name: requiredText('Name', 80, 2), role, isActive: z.boolean() }).partial(),
);

export const listUsersQuery = z.object({
  role: optionalFilter(role),
  isActive: optionalFilter(z.stringbool()),
  search,
});

/* ------------------------------------------------------------------ incidents */

const tags = z
  .array(z.string().trim().toLowerCase().min(1).max(30, 'Tags must be 30 characters or fewer.'))
  .max(10, 'Use at most 10 tags.')
  .transform((values) => [...new Set(values)]);

const incidentFields = {
  title: requiredText('Title', 160, 5),
  description: requiredText('Description', 5000, 10),
  serviceId: objectId,
  environment: z.enum(ENVIRONMENTS),
  severity: z.enum(SEVERITIES),
  assigneeId: objectId.nullable(),
  impactDescription: optionalText('Impact', 2000),
  tags,
};

export const createIncidentBody = z.strictObject({
  ...incidentFields,
  assigneeId: incidentFields.assigneeId.default(null),
  impactDescription: incidentFields.impactDescription.default(''),
  tags: tags.default([]),
});

export const updateIncidentBody = atLeastOneField(z.strictObject(incidentFields).partial());

export const changeStatusBody = z
  .strictObject({
    status: z.enum(INCIDENT_STATUSES),
    note: optionalText('Note', 500).optional(),
    /** Administrators set this to deliberately step outside the normal lifecycle. */
    correction: z.boolean().default(false),
    reason: optionalText('Reason', 500).optional(),
  })
  .refine((body) => !body.correction || (body.reason?.length ?? 0) >= 10, {
    path: ['reason'],
    message: 'Explain the correction in at least 10 characters.',
  });

export const INCIDENT_SORT_FIELDS = [
  'incidentNumber',
  'title',
  'severity',
  'status',
  'slaDeadlineAt',
  'createdAt',
  'updatedAt',
];

export const listIncidentsQuery = z.object({
  ...pagination,
  search,
  severity: optionalFilter(z.enum(SEVERITIES)),
  // ACTIVE is shorthand for "anything not resolved".
  status: optionalFilter(z.enum([...INCIDENT_STATUSES, 'ACTIVE'])),
  serviceId: optionalFilter(objectId),
  environment: optionalFilter(z.enum(ENVIRONMENTS)),
  assigneeId: optionalFilter(z.union([objectId, z.literal('unassigned')])),
  sla: optionalFilter(z.enum(SLA_STATES)),
  sortBy: z.enum(INCIDENT_SORT_FIELDS).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

/** The file holds every page. */
export const exportIncidentsQuery = listIncidentsQuery.omit({ page: true, limit: true });

export const createCommentBody = z.strictObject({
  content: requiredText('Comment', 4000),
  type: z.enum(COMMENT_TYPES).default('COMMENT'),
});

export const pageQuery = z.object({ ...pagination, limit: pagination.limit.default(50) });

/* ------------------------------------------------------------------ handoffs */

const handoffIncidentSelection = z.strictObject({
  incidentId: objectId,
  investigationContext: optionalText('Investigation details', 3000).default(''),
  blocker: optionalText('Blocker', 1000).default(''),
  nextAction: optionalText('Next action', 1000).default(''),
});

const handoffFields = {
  title: requiredText('Title', 140, 3),
  shiftStartAt: dateTime('Shift start'),
  shiftEndAt: dateTime('Shift end'),
  outgoingEngineerId: objectId.optional(),
  incomingEngineerId: objectId,
  summary: optionalText('Summary', 4000),
  operationalFocus: optionalText('Operational focus', 1000),
  blockers: optionalText('Blockers', 2000),
  notes: optionalText('Notes', 2000),
  incidents: z
    .array(handoffIncidentSelection)
    .max(50, 'Select at most 50 incidents.')
    .refine(
      (items) => new Set(items.map((item) => item.incidentId)).size === items.length,
      'Each incident can only be selected once.',
    ),
  actionItems: z.array(z.strictObject(actionItemInput)).max(50, 'Add at most 50 action items.'),
};

export const createHandoffBody = z.strictObject({
  ...handoffFields,
  summary: handoffFields.summary.default(''),
  operationalFocus: handoffFields.operationalFocus.default(''),
  blockers: handoffFields.blockers.default(''),
  notes: handoffFields.notes.default(''),
  incidents: handoffFields.incidents.default([]),
  actionItems: handoffFields.actionItems.default([]),
});

export const updateHandoffBody = atLeastOneField(z.strictObject(handoffFields).partial());

export const suggestIncidentsQuery = z.object({ outgoingEngineerId: objectId });

/** Whether something was written, not what, so unpublished text never leaves the form. */
export const checkContinuityBody = z.strictObject({
  outgoingEngineerId: objectId,
  hasSummary: z.boolean(),
  incidents: z
    .array(z.strictObject({ incidentId: objectId, hasContext: z.boolean(), hasNextAction: z.boolean() }))
    .max(50),
});

export const acknowledgeHandoffBody = z.strictObject({
  note: optionalText('Confirmation note', 1000).default(''),
  /** Also assigns the unresolved incidents to the incoming engineer. */
  takeOver: z.boolean().default(false),
});

export const completeHandoffBody = z.strictObject({
  reason: optionalText('Completion reason', 1000).default(''),
});

export const updateHandoffActionBody = z.strictObject({ status: actionStatus });
export const handoffActionParams = z.object({ id: objectId, actionItemId: objectId });

export const listHandoffsQuery = z.object({
  ...pagination,
  search,
  status: optionalFilter(z.enum(Object.values(HANDOFF_STATUS))),
  engineerId: optionalFilter(objectId),
  /** `incoming` limits results to handoffs addressed to the signed-in user. */
  box: optionalFilter(z.enum(['incoming', 'outgoing'])),
  from: optionalFilter(dateTime('From')),
  to: optionalFilter(dateTime('To')),
});

/* ------------------------------------------------------------------ services and runbooks */

const serviceFields = {
  name: requiredText('Name', 80, 2),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(80)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single hyphens.'),
  description: requiredText('Description', 1000, 10),
  ownerId: objectId,
};

export const createServiceBody = z.strictObject(serviceFields);
export const updateServiceBody = atLeastOneField(
  z.strictObject({ ...serviceFields, isActive: z.boolean() }).partial(),
);
export const listServicesQuery = z.object({
  search,
  isActive: optionalFilter(z.stringbool()),
});

const lines = (label, min) =>
  z
    .array(requiredText(label, 500))
    .min(min, `Add at least ${min} entry.`)
    .max(30, 'Use at most 30 entries.');

const runbookFields = {
  title: requiredText('Title', 160, 5),
  serviceId: objectId,
  description: requiredText('Description', 2000, 10),
  symptoms: lines('Symptom', 1),
  possibleCauses: lines('Cause', 1),
  investigationSteps: lines('Step', 1),
  mitigationSteps: lines('Step', 1),
  verificationSteps: lines('Step', 1),
};

export const createRunbookBody = z.strictObject(runbookFields);
export const updateRunbookBody = atLeastOneField(z.strictObject(runbookFields).partial());
export const listRunbooksQuery = z.object({
  ...pagination,
  search,
  serviceId: optionalFilter(objectId),
});

/* ------------------------------------------------------------------ postmortems */

const postmortemFields = {
  status: z.enum(Object.values(POSTMORTEM_STATUS)),
  summary: requiredText('Summary', 5000, 10),
  impact: optionalText('Impact', 5000),
  rootCause: optionalText('Root cause', 5000),
  resolution: optionalText('Resolution', 5000),
  lessonsLearned: optionalText('Lessons learned', 5000),
  actionItems: z
    .array(z.strictObject({ ...actionItemInput, status: actionStatus.optional() }))
    .max(50, 'Add at most 50 action items.'),
};

export const createPostmortemBody = z.strictObject({
  status: postmortemFields.status.default(POSTMORTEM_STATUS.DRAFT),
  summary: postmortemFields.summary,
  impact: postmortemFields.impact.default(''),
  rootCause: postmortemFields.rootCause.default(''),
  resolution: postmortemFields.resolution.default(''),
  lessonsLearned: postmortemFields.lessonsLearned.default(''),
  actionItems: postmortemFields.actionItems.default([]),
});

export const updatePostmortemBody = atLeastOneField(z.strictObject(postmortemFields).partial());

/* ------------------------------------------------------------------ dashboard, insights and search */

const isTimeZone = (value) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

const timezone = z.string().max(64).refine(isTimeZone, 'Unknown time zone.').default('UTC');

export const dashboardQuery = z.object({
  days: z.enum(['7', '30']).default('7').transform(Number),
  // Lets "incidents per day" follow the viewer's calendar rather than UTC.
  timezone,
});

export const activityQuery = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const insightsQuery = z.object({
  days: z.enum(['30', '90']).default('30').transform(Number),
  timezone,
});

export const searchQuery = z.object({ q: searchText.min(2, 'Type at least 2 characters.') });
