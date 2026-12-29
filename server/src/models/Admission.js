import mongoose from 'mongoose';

export const ADMISSION_STATUSES = ['active', 'discharged'];

const admissionSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    // Set when the admission followed an appointment, which makes it inpatient.
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', default: null },
    ward: { type: String, required: true },
    bed: { type: String, required: true },
    // Lower-cased, so "Ward A" and "ward a" are the same place.
    wardKey: { type: String, required: true },
    bedKey: { type: String, required: true },
    admittedOn: { type: String, required: true }, // YYYY-MM-DD
    dailyChargeCents: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
    dischargedOn: { type: String, default: null },
    days: { type: Number, default: null }, // days to bill, set at discharge
    status: { type: String, required: true, enum: ADMISSION_STATUSES, default: 'active' },
  },
  { timestamps: true },
);

// The database itself refuses a second active admission for a patient or bed.
const whileActive = { unique: true, partialFilterExpression: { status: 'active' } };
admissionSchema.index({ patient: 1 }, whileActive);
admissionSchema.index({ wardKey: 1, bedKey: 1 }, whileActive);
admissionSchema.index(
  { appointment: 1 },
  { unique: true, partialFilterExpression: { appointment: { $type: 'objectId' } } },
);
admissionSchema.index({ patient: 1, admittedOn: -1 });

export const Admission = mongoose.model('Admission', admissionSchema);
