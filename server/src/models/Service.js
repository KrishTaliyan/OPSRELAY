import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 80 },
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Services are retired rather than deleted, so historical incidents keep a valid reference.
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

serviceSchema.index({ slug: 1 }, { unique: true });
serviceSchema.index({ isActive: 1, name: 1 });

export const Service = mongoose.model('Service', serviceSchema);
