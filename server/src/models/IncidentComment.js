import mongoose from 'mongoose';
import { COMMENT_TYPES } from '../config/constants.js';

const { ObjectId } = mongoose.Schema.Types;

const incidentCommentSchema = new mongoose.Schema(
  {
    incidentId: { type: ObjectId, ref: 'Incident', required: true, immutable: true },
    authorId: { type: ObjectId, ref: 'User', required: true, immutable: true },
    // Investigation notes are technical findings; the latest one is captured by shift handoffs.
    type: { type: String, enum: COMMENT_TYPES, default: 'COMMENT' },
    content: { type: String, required: true, trim: true, maxlength: 4000 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

incidentCommentSchema.index({ incidentId: 1, createdAt: -1 });

export const IncidentComment = mongoose.model('IncidentComment', incidentCommentSchema);
