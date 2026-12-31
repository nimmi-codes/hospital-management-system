import mongoose from 'mongoose';

export const MEDICINE_FORMS = ['tablet', 'capsule', 'syrup', 'injection', 'cream', 'drops', 'inhaler', 'other'];

const medicineSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    strength: { type: String, required: true, trim: true },
    form: { type: String, required: true, enum: MEDICINE_FORMS },
    // Lower-cased name, strength and form, so the same medicine is added once.
    key: { type: String, required: true, unique: true },
    unitPriceCents: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
    // At or below this quantity the medicine is listed as low on stock.
    lowStockLevel: { type: Number, required: true, min: 0, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Medicine = mongoose.model('Medicine', medicineSchema);
