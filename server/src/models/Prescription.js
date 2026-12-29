import mongoose from 'mongoose';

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

// Kept apart from the medical record, so the pharmacy never needs the diagnosis.
const prescriptionSchema = new mongoose.Schema(
  {
    record: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicalRecord', required: true, unique: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    items: [prescriptionItemSchema],
    // Cancelled when the doctor removes every medicine from the record.
    status: { type: String, required: true, enum: ['pending', 'cancelled'], default: 'pending' },
  },
  { timestamps: true },
);

export const Prescription = mongoose.model('Prescription', prescriptionSchema);
