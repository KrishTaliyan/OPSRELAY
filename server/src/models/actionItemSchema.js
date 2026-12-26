import mongoose from 'mongoose';
import { ACTION_STATUS } from '../config/constants.js';

/** Shared by handoffs and postmortems, which both track owned follow-up work. */
export const actionItemSchema = new mongoose.Schema({
  description: { type: String, required: true, trim: true, maxlength: 500 },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  dueAt: { type: Date, default: null },
  status: { type: String, enum: Object.values(ACTION_STATUS), default: ACTION_STATUS.PENDING },
  createdAt: { type: Date, required: true },
  completedAt: { type: Date, default: null },
});
