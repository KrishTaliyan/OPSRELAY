import * as z from 'zod';
import { fromLocalInput, toLocalInput } from '../../utils/format.js';

const MINUTE = 60_000;
const MAX_SHIFT_MS = 7 * 24 * 60 * MINUTE;

export const handoffSchema = z
  .object({
    title: z.string().trim().min(3, 'Use at least 3 characters.').max(140, 'Use 140 characters or fewer.'),
    shiftStartAt: z.string().min(1, 'Choose when the shift started.'),
    shiftEndAt: z.string().min(1, 'Choose when the shift ends.'),
    outgoingEngineerId: z.string().min(1, 'Choose the outgoing engineer.'),
    incomingEngineerId: z.string().min(1, 'Choose the incoming engineer.'),
    summary: z.string().trim().max(4000, 'Use 4000 characters or fewer.'),
    operationalFocus: z.string().trim().max(1000, 'Use 1000 characters or fewer.'),
    blockers: z.string().trim().max(2000, 'Use 2000 characters or fewer.'),
    notes: z.string().trim().max(2000, 'Use 2000 characters or fewer.'),
    incidents: z.array(
      z.object({
        incidentId: z.string(),
        incidentNumber: z.string(),
        title: z.string(),
        investigationContext: z.string().trim().max(3000, 'Use 3000 characters or fewer.'),
        blocker: z.string().trim().max(1000, 'Use 1000 characters or fewer.'),
        nextAction: z.string().trim().max(1000, 'Use 1000 characters or fewer.'),
      }),
    ),
    actionItems: z.array(
      z.object({
        itemId: z.string().optional(),
        description: z.string().trim().min(3, 'Describe the task.').max(500, 'Use 500 characters or fewer.'),
        ownerId: z.string().min(1, 'Choose an owner.'),
        dueAt: z.string(),
      }),
    ),
  })
  .superRefine((values, ctx) => {
    const length = new Date(values.shiftEndAt) - new Date(values.shiftStartAt);
    if (length <= 0) {
      ctx.addIssue({ code: 'custom', path: ['shiftEndAt'], message: 'The shift must end after it starts.' });
    } else if (length > MAX_SHIFT_MS) {
      ctx.addIssue({ code: 'custom', path: ['shiftEndAt'], message: 'A shift can be at most 7 days long.' });
    }
    if (values.incomingEngineerId && values.incomingEngineerId === values.outgoingEngineerId) {
      ctx.addIssue({
        code: 'custom',
        path: ['incomingEngineerId'],
        message: 'Choose someone other than the outgoing engineer.',
      });
    }
  });

/** A new handoff defaults to an eight-hour shift that ends now, to the nearest 15 minutes. */
export function emptyHandoff(user, now = Date.now()) {
  const end = Math.round(now / (15 * MINUTE)) * 15 * MINUTE;
  return {
    title: '',
    shiftStartAt: toLocalInput(end - 8 * 60 * MINUTE),
    shiftEndAt: toLocalInput(end),
    outgoingEngineerId: user.id,
    incomingEngineerId: '',
    summary: '',
    operationalFocus: '',
    blockers: '',
    notes: '',
    incidents: [],
    actionItems: [],
  };
}

export const toFormValues = (handoff) => ({
  title: handoff.title,
  shiftStartAt: toLocalInput(handoff.shiftStartAt),
  shiftEndAt: toLocalInput(handoff.shiftEndAt),
  outgoingEngineerId: handoff.outgoingEngineer.id,
  incomingEngineerId: handoff.incomingEngineer.id,
  summary: handoff.summary,
  operationalFocus: handoff.operationalFocus,
  blockers: handoff.blockers,
  notes: handoff.notes,
  incidents: handoff.incidentSnapshots.map((snapshot) => ({
    incidentId: snapshot.incidentId,
    incidentNumber: snapshot.incidentNumber,
    title: snapshot.title,
    investigationContext: snapshot.investigationContext,
    blocker: snapshot.blocker,
    nextAction: snapshot.nextAction,
  })),
  actionItems: handoff.actionItems.map((item) => ({
    itemId: item.id,
    description: item.description,
    ownerId: item.owner?.id ?? '',
    dueAt: toLocalInput(item.dueAt),
  })),
});

/** Sends incident ids and the engineer's own notes only. The server fills in every incident fact. */
export const toRequestBody = (values) => ({
  ...values,
  shiftStartAt: fromLocalInput(values.shiftStartAt),
  shiftEndAt: fromLocalInput(values.shiftEndAt),
  incidents: values.incidents.map(({ incidentId, investigationContext, blocker, nextAction }) => ({
    incidentId,
    investigationContext,
    blocker,
    nextAction,
  })),
  actionItems: values.actionItems.map(({ itemId, description, ownerId, dueAt }) => ({
    ...(itemId && { id: itemId }),
    description,
    ownerId,
    dueAt: fromLocalInput(dueAt),
  })),
});
