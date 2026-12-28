import mongoose from 'mongoose';

export const LEAVE_TYPES = ['annual', 'casual', 'sick', 'maternity', 'unpaid', 'other'];
export const LEAVE_STATUSES = ['pending', 'approved', 'rejected'];

const leaveSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
    startDate: { type: String, required: true }, // YYYY-MM-DD, both days included
    endDate: { type: String, required: true },
    type: { type: String, required: true, enum: LEAVE_TYPES },
    reason: { type: String, required: true, trim: true },
    status: { type: String, required: true, enum: LEAVE_STATUSES, default: 'pending' },
  },
  { timestamps: true },
);

leaveSchema.index({ employee: 1, startDate: 1 });

export const Leave = mongoose.model('Leave', leaveSchema);
