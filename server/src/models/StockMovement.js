import mongoose from 'mongoose';

// One line for every change of a batch's quantity. Never edited or removed.
const stockMovementSchema = new mongoose.Schema(
  {
    medicine: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
    batch: { type: mongoose.Schema.Types.ObjectId, ref: 'StockBatch', required: true },
    type: { type: String, required: true, enum: ['received', 'adjusted', 'dispensed'] },
    change: { type: Number, required: true }, // negative when stock leaves
    balance: { type: Number, required: true, min: 0 }, // quantity in the batch afterwards
    reason: { type: String, default: '' }, // for adjustments
    prescription: { type: mongoose.Schema.Types.ObjectId, ref: 'Prescription', default: null },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

stockMovementSchema.index({ createdAt: -1 });

export const StockMovement = mongoose.model('StockMovement', stockMovementSchema);
