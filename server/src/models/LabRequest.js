import mongoose from 'mongoose';

export const LAB_STATUSES = ['requested', 'sample_collected', 'completed', 'cancelled'];

const resultSchema = new mongoose.Schema(
  {
    value: { type: Number, required: true },
    remarks: { type: String, default: '' },
    // Where the value lies compared with the normal range.
    flag: { type: String, required: true, enum: ['low', 'normal', 'high'] },
    enteredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    enteredAt: { type: Date, required: true },
    // Why this result replaced the one before it. Empty for the first result.
    correctionReason: { type: String, default: '' },
  },
  { _id: false },
);

// One requested test. Tests requested together share an `order` and a report.
const labRequestSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, required: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    test: { type: mongoose.Schema.Types.ObjectId, ref: 'LabTest', required: true },
    // Copied from the test, so later changes do not alter old requests.
    name: { type: String, required: true },
    sampleType: { type: String, required: true },
    unit: { type: String, required: true },
    normalLow: { type: Number, default: null },
    normalHigh: { type: Number, default: null },
    priceCents: { type: Number, required: true },
    status: { type: String, required: true, enum: LAB_STATUSES, default: 'requested' },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    collectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    collectedAt: { type: Date, default: null },
    result: { type: resultSchema, default: null },
    // Results replaced by a correction, oldest first.
    earlierResults: [resultSchema],
  },
  { timestamps: true },
);

labRequestSchema.index({ status: 1, createdAt: 1 });
labRequestSchema.index({ patient: 1, status: 1, 'result.enteredAt': -1 });
labRequestSchema.index({ order: 1 });

export const LabRequest = mongoose.model('LabRequest', labRequestSchema);
