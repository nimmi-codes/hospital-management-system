import mongoose from 'mongoose';

const employeeSchema = new mongoose.Schema(
  {
    employeeNumber: { type: String, required: true, unique: true },
    fullName: { type: String, required: true, trim: true },
    jobTitle: { type: String, required: true, trim: true },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    phone: { type: String, required: true },
    email: { type: String, default: '' },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    active: { type: Boolean, default: true },
    // Raised by every leave change, so that concurrent changes for one employee
    // conflict and are retried instead of both passing the overlap check.
    leaveRevision: { type: Number, default: 0 },
  },
  { timestamps: true },
);

// A user account can belong to one employee only.
employeeSchema.index({ user: 1 }, { unique: true, partialFilterExpression: { user: { $type: 'objectId' } } });

export const Employee = mongoose.model('Employee', employeeSchema);
