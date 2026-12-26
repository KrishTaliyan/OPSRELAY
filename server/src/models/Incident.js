import mongoose from 'mongoose';
import { ENVIRONMENTS, INCIDENT_STATUSES, SEVERITIES } from '../config/constants.js';

const { ObjectId } = mongoose.Schema.Types;

const incidentSchema = new mongoose.Schema(
  {
    incidentNumber: { type: String, required: true, immutable: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    serviceId: { type: ObjectId, ref: 'Service', required: true },
    environment: { type: String, enum: ENVIRONMENTS, required: true },
    severity: { type: String, enum: SEVERITIES, required: true },
    status: { type: String, enum: INCIDENT_STATUSES, default: 'OPEN' },
    reporterId: { type: ObjectId, ref: 'User', required: true, immutable: true },
    assigneeId: { type: ObjectId, ref: 'User', default: null },
    impactDescription: { type: String, trim: true, maxlength: 2000, default: '' },
    tags: { type: [String], default: [] },
    // Snapshot of the SLA policy at creation. Immutable, so a severity change never moves the deadline.
    slaTargetMinutes: { type: Number, required: true, min: 1, immutable: true },
    slaDeadlineAt: { type: Date, required: true, immutable: true },
    acknowledgedAt: { type: Date, default: null },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

incidentSchema.pre('validate', function checkResolutionTimestamp() {
  if ((this.status === 'RESOLVED') !== Boolean(this.resolvedAt)) {
    this.invalidate('resolvedAt', 'resolvedAt must be set exactly when the incident is resolved');
  }
});

incidentSchema.index({ incidentNumber: 1 }, { unique: true });
incidentSchema.index({ status: 1, severity: 1 });
incidentSchema.index({ status: 1, slaDeadlineAt: 1 });
incidentSchema.index({ serviceId: 1, status: 1 });
incidentSchema.index({ assigneeId: 1, status: 1 });
incidentSchema.index({ severity: 1 });
incidentSchema.index({ environment: 1 });
incidentSchema.index({ createdAt: -1 });
incidentSchema.index({ updatedAt: -1 });
incidentSchema.index({ resolvedAt: -1 });
incidentSchema.index({ status: 1, resolvedAt: -1 });

export const Incident = mongoose.model('Incident', incidentSchema);
