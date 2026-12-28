import mongoose from 'mongoose';

export const WEEK_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

// Times are minutes after midnight, in the hospital's time zone.
const workingPeriodSchema = new mongoose.Schema(
  {
    day: { type: String, required: true, enum: WEEK_DAYS },
    startMinute: { type: Number, required: true },
    endMinute: { type: Number, required: true },
    slotMinutes: { type: Number, required: true },
  },
  { _id: false },
);

const doctorSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true, unique: true },
    specialization: { type: String, required: true, trim: true },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    consultationFeeCents: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },
    schedule: [workingPeriodSchema],
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Doctor = mongoose.model('Doctor', doctorSchema);
