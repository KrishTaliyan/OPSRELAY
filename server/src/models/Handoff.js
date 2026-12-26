import mongoose from 'mongoose';
import { ENVIRONMENTS, HANDOFF_STATUS, INCIDENT_STATUSES, SEVERITIES } from '../config/constants.js';
import { actionItemSchema } from './actionItemSchema.js';

const { ObjectId } = mongoose.Schema.Types;

export const HANDOFF_EVENT_TYPES = Object.freeze([
  'DRAFTED',
  'DRAFT_UPDATED',
  'PUBLISHED',
  'ACKNOWLEDGED',
  'ACTION_ITEM_CREATED',
  'ACTION_ITEM_UPDATED',
  'COMPLETED',
]);

const text = (maxlength) => ({ type: String, trim: true, maxlength, default: '' });

/**
 * A copy of the incident as it was at handoff time. Names are stored as text on purpose:
 * renaming a service or reassigning the incident later must not rewrite history.
 */
const incidentSnapshotSchema = new mongoose.Schema(
  {
    incidentId: { type: ObjectId, ref: 'Incident', required: true },
    incidentNumber: { type: String, required: true },
    title: { type: String, required: true },
    severity: { type: String, enum: SEVERITIES, required: true },
    status: { type: String, enum: INCIDENT_STATUSES, required: true },
    environment: { type: String, enum: ENVIRONMENTS, required: true },
    serviceName: { type: String, required: true },
    assigneeName: { type: String, default: null },
    lastUpdatedAt: { type: Date, required: true },
    slaDeadlineAt: { type: Date, required: true },
    capturedAt: { type: Date, required: true },
    // Newest investigation note on the incident when the snapshot was captured.
    latestNote: {
      type: new mongoose.Schema({ content: String, authorName: String, createdAt: Date }, { _id: false }),
      default: null,
    },
    // Written by the outgoing engineer.
    investigationContext: text(3000),
    blocker: text(1000),
    nextAction: text(1000),
  },
  { _id: false },
);

/** The continuity check as it was when the handoff was published. */
const continuitySchema = new mongoose.Schema(
  {
    passed: { type: Number, required: true },
    total: { type: Number, required: true },
    gaps: [
      new mongoose.Schema(
        { code: String, message: String, incidentId: String, incidentNumber: String },
        { _id: false },
      ),
    ],
  },
  { _id: false },
);

const handoffEventSchema = new mongoose.Schema({
  type: { type: String, enum: HANDOFF_EVENT_TYPES, required: true },
  actorId: { type: ObjectId, ref: 'User', required: true },
  description: { type: String, required: true, maxlength: 1200 },
  createdAt: { type: Date, required: true },
});

const handoffSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    shiftStartAt: { type: Date, required: true },
    shiftEndAt: { type: Date, required: true },
    outgoingEngineerId: { type: ObjectId, ref: 'User', required: true },
    incomingEngineerId: { type: ObjectId, ref: 'User', required: true },
    createdById: { type: ObjectId, ref: 'User', required: true, immutable: true },
    summary: text(4000),
    operationalFocus: text(1000),
    blockers: text(2000),
    notes: text(2000),
    status: { type: String, enum: Object.values(HANDOFF_STATUS), default: HANDOFF_STATUS.DRAFT },
    incidentSnapshots: { type: [incidentSnapshotSchema], default: [] },
    actionItems: { type: [actionItemSchema], default: [] },
    // Null for drafts, which are checked live, and for handoffs published before the check existed.
    continuity: { type: continuitySchema, default: null },
    acknowledgementNote: text(1000),
    publishedAt: { type: Date, default: null },
    publishedById: { type: ObjectId, ref: 'User', default: null },
    acknowledgedAt: { type: Date, default: null },
    acknowledgedById: { type: ObjectId, ref: 'User', default: null },
    completedAt: { type: Date, default: null },
    completedById: { type: ObjectId, ref: 'User', default: null },
    completionReason: text(1000),
    // Embedded so a transition and its history entry are always one atomic write.
    events: { type: [handoffEventSchema], default: [] },
  },
  { timestamps: true },
);

handoffSchema.index({ status: 1, publishedAt: -1 });
handoffSchema.index({ incomingEngineerId: 1, status: 1 });
handoffSchema.index({ outgoingEngineerId: 1, status: 1 });
handoffSchema.index({ 'incidentSnapshots.incidentId': 1 });
handoffSchema.index({ 'actionItems.ownerId': 1, status: 1 });
handoffSchema.index({ shiftStartAt: -1 });

export const Handoff = mongoose.model('Handoff', handoffSchema);
