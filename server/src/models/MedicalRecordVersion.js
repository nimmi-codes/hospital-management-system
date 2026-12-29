import mongoose from 'mongoose';
import { prescriptionItemSchema } from './Prescription.js';

// An earlier version of a medical record, copied here before each edit.
const medicalRecordVersionSchema = new mongoose.Schema({
  record: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicalRecord', required: true },
  version: { type: Number, required: true },
  diagnosis: { type: String, required: true },
  treatment: { type: String, default: '' },
  notes: { type: String, default: '' },
  prescription: [prescriptionItemSchema],
  savedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  savedAt: { type: Date, required: true },
});

medicalRecordVersionSchema.index({ record: 1, version: -1 }, { unique: true });

export const MedicalRecordVersion = mongoose.model('MedicalRecordVersion', medicalRecordVersionSchema);
