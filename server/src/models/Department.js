import mongoose from 'mongoose';

const departmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    // Lower-cased name, so "Cardiology" and "cardiology" cannot both exist.
    nameKey: { type: String, required: true, unique: true },
    description: { type: String, default: '' },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Department = mongoose.model('Department', departmentSchema);
