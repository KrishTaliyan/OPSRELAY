import mongoose from 'mongoose';
import { POSTMORTEM_STATUS } from '../config/constants.js';
import { actionItemSchema } from './actionItemSchema.js';

const { ObjectId } = mongoose.Schema.Types;
const text = { type: String, trim: true, maxlength: 5000, default: '' };

const postmortemSchema = new mongoose.Schema(
  {
    incidentId: { type: ObjectId, ref: 'Incident', required: true, immutable: true },
    status: { type: String, enum: Object.values(POSTMORTEM_STATUS), default: POSTMORTEM_STATUS.DRAFT },
    summary: { ...text, required: true },
    impact: text,
    rootCause: text,
    resolution: text,
    lessonsLearned: text,
    actionItems: { type: [actionItemSchema], default: [] },
    authorId: { type: ObjectId, ref: 'User', required: true, immutable: true },
  },
  { timestamps: true },
);

// The database, not just a prior lookup, guarantees one postmortem per incident.
postmortemSchema.index({ incidentId: 1 }, { unique: true });

export const Postmortem = mongoose.model('Postmortem', postmortemSchema);
