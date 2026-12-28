import mongoose from 'mongoose';

export const GENDERS = ['male', 'female', 'other'];

const patientSchema = new mongoose.Schema(
  {
    patientNumber: { type: String, required: true, unique: true, immutable: true },
    fullName: { type: String, required: true, trim: true },
    dateOfBirth: { type: String, required: true }, // YYYY-MM-DD
    gender: { type: String, required: true, enum: GENDERS },
    phone: { type: String, required: true },
    // Digits of `phone`, so a search works however the number was typed.
    phoneDigits: { type: String, required: true },
    address: { type: String, default: '' },
  },
  { timestamps: true },
);

export const Patient = mongoose.model('Patient', patientSchema);
