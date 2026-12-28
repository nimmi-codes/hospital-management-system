import mongoose from 'mongoose';

export const APPOINTMENT_STATUSES = ['scheduled', 'checked_in', 'completed', 'cancelled', 'no_show'];

const appointmentSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    startMinute: { type: Number, required: true }, // minutes after midnight
    endMinute: { type: Number, required: true },
    status: { type: String, required: true, enum: APPOINTMENT_STATUSES, default: 'scheduled' },
    // Kept in step with `status`: false only for a cancelled appointment.
    holdsSlot: { type: Boolean, required: true, default: true },
    cancelReason: { type: String, default: '' },
  },
  { timestamps: true },
);

// The database itself refuses a second booking of a slot. Cancelled appointments
// are left out of the index, which frees their slot.
appointmentSchema.index(
  { doctor: 1, date: 1, startMinute: 1 },
  { unique: true, partialFilterExpression: { holdsSlot: true } },
);
appointmentSchema.index({ date: 1, startMinute: 1 });
appointmentSchema.index({ patient: 1, date: -1 });

export const Appointment = mongoose.model('Appointment', appointmentSchema);
