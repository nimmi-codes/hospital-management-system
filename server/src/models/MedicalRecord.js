import mongoose from 'mongoose';

const medicalRecordSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    // Exactly one of these is set.
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', default: null },
    admission: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission', default: null },
    visitDate: { type: String, required: true }, // YYYY-MM-DD
    diagnosis: { type: String, required: true },
    treatment: { type: String, default: '' },
    notes: { type: String, default: '' },
    version: { type: Number, required: true, default: 1 },
    // Who wrote the current version, and when.
    savedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    savedAt: { type: Date, required: true },
  },
  { timestamps: true },
);

medicalRecordSchema.index({ patient: 1, visitDate: -1 });
// One record per appointment. An admission can have many.
medicalRecordSchema.index(
  { appointment: 1 },
  { unique: true, partialFilterExpression: { appointment: { $type: 'objectId' } } },
);

export const MedicalRecord = mongoose.model('MedicalRecord', medicalRecordSchema);
