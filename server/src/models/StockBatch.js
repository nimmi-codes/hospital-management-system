import mongoose from 'mongoose';

const stockBatchSchema = new mongoose.Schema(
  {
    medicine: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
    batchNumber: { type: String, required: true },
    // Lower-cased, so "b12" and "B12" are the same batch.
    batchKey: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0 },
    expiryDate: { type: String, required: true }, // YYYY-MM-DD, the last day it may be used
    receivedOn: { type: String, required: true },
  },
  { timestamps: true },
);

stockBatchSchema.index({ medicine: 1, batchKey: 1 }, { unique: true });
stockBatchSchema.index({ medicine: 1, expiryDate: 1 });
stockBatchSchema.index({ expiryDate: 1 });

export const StockBatch = mongoose.model('StockBatch', stockBatchSchema);
