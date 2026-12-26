import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;
const lines = { type: [{ type: String, trim: true, maxlength: 500 }], default: [] };

const runbookSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    serviceId: { type: ObjectId, ref: 'Service', required: true },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    symptoms: lines,
    possibleCauses: lines,
    investigationSteps: lines,
    mitigationSteps: lines,
    verificationSteps: lines,
    // Marks seeded, illustrative procedures so the interface can label them as samples.
    isSample: { type: Boolean, default: false },
    createdById: { type: ObjectId, ref: 'User', required: true, immutable: true },
  },
  { timestamps: true },
);

runbookSchema.index({ serviceId: 1, title: 1 });

export const Runbook = mongoose.model('Runbook', runbookSchema);
