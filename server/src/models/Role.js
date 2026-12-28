import mongoose from 'mongoose';

const roleSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    permissions: [{ type: String }],
  },
  { timestamps: true },
);

export const Role = mongoose.model('Role', roleSchema);
