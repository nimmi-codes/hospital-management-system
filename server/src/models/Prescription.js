import mongoose from 'mongoose';

export const PRESCRIPTION_STATUSES = ['pending', 'dispensed', 'cancelled'];

// The medicine's name is copied, so a later change does not alter old records.
export const prescriptionItemSchema = new mongoose.Schema(
  {
    medicine: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
    name: { type: String, required: true },
    strength: { type: String, required: true },
    form: { type: String, required: true },
    dose: { type: String, required: true },
    frequency: { type: String, required: true },
    duration: { type: String, required: true },
    quantity: { type: Number, required: true },
  },
  { _id: false },
);

const dispensedItemSchema = prescriptionItemSchema.clone().add({
  // How much has been handed out so far. The rest is still pending.
  dispensedQuantity: { type: Number, required: true, min: 0, default: 0 },
});

// Kept apart from the medical record, so the pharmacy never needs the diagnosis.
const prescriptionSchema = new mongoose.Schema(
  {
    record: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicalRecord', required: true, unique: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    items: [dispensedItemSchema],
    // Dispensed only once every item is complete. Cancelled when the doctor
    // removes every medicine from the record.
    status: { type: String, required: true, enum: PRESCRIPTION_STATUSES, default: 'pending' },
    // Raised by every change, so nobody dispenses from an outdated screen.
    revision: { type: Number, required: true, default: 0 },
  },
  { timestamps: true },
);

prescriptionSchema.index({ status: 1, createdAt: 1 });

export const Prescription = mongoose.model('Prescription', prescriptionSchema);
