import mongoose from 'mongoose';

const labTestSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    sampleType: { type: String, required: true, trim: true },
    // Lower-cased name and sample type, so the same test is added once.
    key: { type: String, required: true, unique: true },
    unit: { type: String, required: true, trim: true },
    // The normal range includes both ends. One end may be open (null).
    normalLow: { type: Number, default: null },
    normalHigh: { type: Number, default: null },
    priceCents: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const LabTest = mongoose.model('LabTest', labTestSchema);
