import mongoose from 'mongoose';

export const ATTENDANCE_STATUSES = ['present', 'absent', 'leave'];

const attendanceSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    status: { type: String, required: true, enum: ATTENDANCE_STATUSES },
  },
  { timestamps: true },
);

// One record per employee per day.
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

export const Attendance = mongoose.model('Attendance', attendanceSchema);
