import { Admission } from '../models/Admission.js';
import { Appointment } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';
import { rejectDuplicates } from '../utils/duplicate.js';
import { HttpError } from '../utils/errors.js';
import { paginate, searchFilter } from '../utils/pagination.js';
import { daysBetween } from '../utils/time.js';
import { withTransaction } from '../utils/transaction.js';
import { visibleTo } from './appointmentService.js';
import { recordAudit } from './auditService.js';
import { findPatient, findPatientIds } from './patientService.js';

// Raised by the unique indexes in the Admission model.
const DUPLICATES = {
  patient: ['patientId', 'This patient is already admitted'],
  wardKey: ['bed', 'That bed is already occupied'],
  appointment: ['patientId', 'This appointment already has an admission'],
};

const POPULATE = [
  { path: 'patient', select: 'patientNumber fullName' },
  { path: 'doctor', select: 'specialization employee', populate: { path: 'employee', select: 'fullName' } },
];

const keyOf = (text) => text.toLowerCase().replace(/\s+/g, ' ');

const toPublicAdmission = (a) => ({
  id: String(a._id),
  patient: { id: String(a.patient._id), patientNumber: a.patient.patientNumber, fullName: a.patient.fullName },
  doctor: {
    id: String(a.doctor._id),
    fullName: a.doctor.employee.fullName,
    specialization: a.doctor.specialization,
  },
  ward: a.ward,
  bed: a.bed,
  admittedOn: a.admittedOn,
  dailyChargeCents: a.dailyChargeCents,
  dischargedOn: a.dischargedOn,
  days: a.days,
  status: a.status,
});

// Which of these appointments led to an admission, as a set of IDs.
export async function findAdmittedAppointments(appointmentIds) {
  const ids = await Admission.distinct('appointment', { appointment: { $in: appointmentIds } });
  return new Set(ids.map(String));
}

export async function listAdmissions({ q, page, limit, status, patientId }) {
  const filter = searchFilter(q, ['ward', 'bed']);
  if (q) filter.$or.push({ patient: { $in: await findPatientIds(q) } });
  if (status) filter.status = status;
  if (patientId) filter.patient = patientId;
  const result = await paginate(
    Admission,
    filter,
    { page, limit },
    { sort: { admittedOn: -1, _id: -1 }, populate: POPULATE },
  );
  return { ...result, items: result.items.map(toPublicAdmission) };
}

const fail = (field, message) => {
  throw new HttpError(400, message, { code: 'VALIDATION', fields: { [field]: message } });
};

export async function admitPatient(actor, { patientId, doctorId, appointmentId, dailyCharge, ward, bed, admittedOn }) {
  const scope = appointmentId ? await visibleTo(actor) : null;

  return rejectDuplicates(DUPLICATES, () =>
    withTransaction(async (session) => {
      await findPatient(patientId, session);
      const doctor = await Doctor.findById(doctorId).session(session);
      if (!doctor?.active) fail('doctorId', 'Choose an active doctor');

      if (appointmentId) {
        const appointment = await Appointment.findOne({
          _id: appointmentId,
          patient: patientId,
          status: { $in: ['checked_in', 'completed'] },
          ...scope,
        }).session(session);
        if (!appointment) fail('patientId', 'Choose an appointment this patient has attended');
      }

      const [admission] = await Admission.create(
        [
          {
            patient: patientId,
            doctor: doctorId,
            appointment: appointmentId ?? null,
            ward,
            bed,
            wardKey: keyOf(ward),
            bedKey: keyOf(bed),
            admittedOn,
            dailyChargeCents: dailyCharge,
          },
        ],
        { session },
      );
      await recordAudit({ actor, action: 'create', recordType: 'Admission', recordId: admission._id }, session);
      await admission.populate(POPULATE);
      return toPublicAdmission(admission);
    }),
  );
}

// Days to bill: one per night, and at least one for a same-day stay.
export const billableDays = (admittedOn, dischargedOn) => Math.max(1, daysBetween(admittedOn, dischargedOn));

export function dischargePatient(actor, id, { dischargedOn }) {
  return withTransaction(async (session) => {
    const admission = await Admission.findById(id).session(session);
    if (!admission) throw new HttpError(404, 'Admission not found');
    if (admission.status !== 'active') throw new HttpError(409, 'This patient has already been discharged');
    if (dischargedOn < admission.admittedOn) fail('dischargedOn', 'Discharge date cannot be before the admission date');

    admission.set({ dischargedOn, days: billableDays(admission.admittedOn, dischargedOn), status: 'discharged' });
    await admission.save({ session });
    await recordAudit({ actor, action: 'update', recordType: 'Admission', recordId: id }, session);
    await admission.populate(POPULATE);
    return toPublicAdmission(admission);
  });
}
