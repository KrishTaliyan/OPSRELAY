import mongoose from 'mongoose';

export const ACTIVITY_TYPES = Object.freeze([
  'CREATED',
  'ACKNOWLEDGED',
  'STATUS_CHANGED',
  'STATUS_CORRECTED',
  'RESOLVED',
  'SEVERITY_CHANGED',
  'ASSIGNEE_CHANGED',
  'DETAILS_UPDATED',
  'COMMENT_ADDED',
  'INVESTIGATION_NOTE_ADDED',
  'POSTMORTEM_CREATED',
  'POSTMORTEM_UPDATED',
]);

const { ObjectId, Mixed } = mongoose.Schema.Types;

const incidentActivitySchema = new mongoose.Schema(
  {
    incidentId: { type: ObjectId, ref: 'Incident', required: true },
    actorId: { type: ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ACTIVITY_TYPES, required: true },
    message: { type: String, required: true, maxlength: 1000 },
    metadata: { type: Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// The audit trail is append-only: any attempt to rewrite it through the model is a programming error.
const rejectMutation = () => {
  throw new Error('Incident activity is append-only and cannot be modified.');
};
incidentActivitySchema.pre(
  ['updateOne', 'updateMany', 'findOneAndUpdate', 'findOneAndReplace', 'replaceOne'],
  rejectMutation,
);
incidentActivitySchema.pre(['deleteOne', 'deleteMany', 'findOneAndDelete'], rejectMutation);
incidentActivitySchema.pre('save', function rejectResave() {
  if (!this.isNew) rejectMutation();
});

incidentActivitySchema.index({ incidentId: 1, createdAt: -1 });
incidentActivitySchema.index({ createdAt: -1 });

export const IncidentActivity = mongoose.model('IncidentActivity', incidentActivitySchema);
