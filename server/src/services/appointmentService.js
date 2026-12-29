import mongoose from 'mongoose';
import { PERMISSIONS } from '../config/roles.js';
import { Appointment } from '../models/Appointment.js';
import { Doctor, WEEK_DAYS } from '../models/Doctor.js';
import { Leave } from '../models/Leave.js';
import { rejectDuplicates } from '../utils/duplicate.js';
import { HttpError } from '../utils/errors.js';
import { paginate } from '../utils/pagination.js';
import { minuteNow, today, toTime } from '../utils/time.js';
import { withTransaction } from '../utils/transaction.js';
import { recordAudit } from './auditService.js';
import { findAdmittedAppointments } from './admissionService.js';
import { listDoctors, requireOwnDoctor } from './doctorService.js';
import { findPatient } from './patientService.js';

const SLOT_TAKEN = 'That time is not available. Choose another one.';
// Raised by the unique index on doctor, date and start time.
const DUPLICATES = { doctor: ['start', SLOT_TAKEN] };

const POPULATE = [
  { path: 'patient', select: 'patientNumber fullName' },
  { path: 'doctor', select: 'specialization employee', populate: { path: 'employee', select: 'fullName' } },
];

// Completed, cancelled and no show are final.
const NEXT_STATUSES = {
  scheduled: ['checked_in', 'no_show', 'cancelled'],
  checked_in: ['completed', 'cancelled'],
};

// Statuses the appointment can move to now. A patient cannot check in before
// the day, or be a no show before the start time.
function nextStatuses({ status, date, startMinute }) {
  const day = today();
  const started = date < day || (date === day && startMinute <= minuteNow());
  return (NEXT_STATUSES[status] ?? []).filter((next) => {
    if (next === 'checked_in') return date <= day;
    if (next === 'no_show') return started;
    return true;
  });
}

const toPublicAppointment = (a) => ({
  id: String(a._id),
  patient: {
    id: String(a.patient._id),
    patientNumber: a.patient.patientNumber,
    fullName: a.patient.fullName,
  },
  doctor: {
    id: String(a.doctor._id),
    fullName: a.doctor.employee.fullName,
    specialization: a.doctor.specialization,
  },
  date: a.date,
  start: toTime(a.startMinute),
  end: toTime(a.endMinute),
  status: a.status,
  cancelReason: a.cancelReason,
  nextStatuses: nextStatuses(a),
});

// Limits what a user can reach: everything, or only their own as a doctor.
export async function visibleTo(user) {
  if (user.role.permissions.includes(PERMISSIONS.VIEW_APPOINTMENTS)) return {};
  return { doctor: (await requireOwnDoctor(user))._id };
}

async function rangeFilter(user, { from, to, doctorId }) {
  // The user's own limit comes last, so a doctor filter cannot widen it.
  return {
    date: { $gte: from, $lte: to },
    ...(doctorId && { doctor: new mongoose.Types.ObjectId(doctorId) }),
    ...(await visibleTo(user)),
  };
}

// Every appointment in a day or week.
export async function listCalendar(user, query) {
  const items = await Appointment.find(await rangeFilter(user, query))
    .sort({ date: 1, startMinute: 1, _id: 1 })
    .populate(POPULATE)
    .lean();
  return { items: items.map(toPublicAppointment) };
}

// Number of appointments per day, for the month view. Cancelled ones are left out.
export async function summariseCalendar(user, query) {
  const days = await Appointment.aggregate([
    { $match: { ...(await rangeFilter(user, query)), status: { $ne: 'cancelled' } } },
    { $group: { _id: '$date', count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);
  return { items: days.map(({ _id, count }) => ({ date: _id, count })) };
}

export async function listPatientAppointments(user, { patientId, page, limit }) {
  const filter = { patient: patientId, ...(await visibleTo(user)) };
  const result = await paginate(
    Appointment,
    filter,
    { page, limit },
    { sort: { date: -1, startMinute: -1, _id: -1 }, populate: POPULATE },
  );
  // An appointment without an admission is an outpatient visit.
  const admitted = await findAdmittedAppointments(result.items.map((a) => a._id));
  return {
    ...result,
    items: result.items.map((a) => ({
      ...toPublicAppointment(a),
      visitType: admitted.has(String(a._id)) ? 'inpatient' : 'outpatient',
    })),
  };
}

// Free slots of a doctor on a date, or the reason there are none.
export async function findFreeSlots({ doctorId, date, appointmentId }, session = null) {
  const none = (reason) => ({ slots: [], reason });

  const doctor = await Doctor.findById(doctorId).session(session);
  if (!doctor?.active) return none('This doctor is not available for appointments.');
  const day = today();
  if (date < day) return none('This date is in the past.');

  const weekDay = WEEK_DAYS[(new Date(date).getUTCDay() + 6) % 7];
  const periods = doctor.schedule.filter((p) => p.day === weekDay);
  if (periods.length === 0) return none('The doctor does not work on this day.');

  const onLeave = await Leave.exists({
    employee: doctor.employee,
    status: 'approved',
    startDate: { $lte: date },
    endDate: { $gte: date },
  }).session(session);
  if (onLeave) return none('The doctor is on leave on this day.');

  const booked = await Appointment.find({
    doctor: doctorId,
    date,
    holdsSlot: true,
    ...(appointmentId && { _id: { $ne: appointmentId } }),
  }).session(session);

  const earliest = date === day ? minuteNow() + 1 : 0;
  const slots = [];
  for (const { startMinute, endMinute, slotMinutes } of periods) {
    for (let start = startMinute; start + slotMinutes <= endMinute; start += slotMinutes) {
      const end = start + slotMinutes;
      // Compares whole times: the slot length may have changed since a booking.
      const taken = booked.some((b) => start < b.endMinute && b.startMinute < end);
      if (start >= earliest && !taken) slots.push({ startMinute: start, endMinute: end });
    }
  }
  return slots.length ? { slots } : none('No free times are left on this day.');
}

export async function listFreeSlots(query) {
  const { slots, reason } = await findFreeSlots(query);
  return {
    slots: slots.map((s) => ({ start: toTime(s.startMinute), end: toTime(s.endMinute) })),
    reason: reason ?? null,
  };
}

async function requireFreeSlot(query, start, session) {
  const { slots } = await findFreeSlots(query, session);
  const slot = slots.find((s) => s.startMinute === start);
  if (!slot) throw new HttpError(409, SLOT_TAKEN, { code: 'VALIDATION', fields: { start: SLOT_TAKEN } });
  return slot;
}

export function bookAppointment(actor, { patientId, doctorId, date, start }) {
  return rejectDuplicates(DUPLICATES, () =>
    withTransaction(async (session) => {
      await findPatient(patientId, session);
      const slot = await requireFreeSlot({ doctorId, date }, start, session);
      const [appointment] = await Appointment.create([{ patient: patientId, doctor: doctorId, date, ...slot }], {
        session,
      });
      await recordAudit(
        { actor, action: 'create', recordType: 'Appointment', recordId: appointment._id },
        session,
      );
      await appointment.populate(POPULATE);
      return toPublicAppointment(appointment);
    }),
  );
}

async function findAppointment(id, scope, session) {
  const appointment = await Appointment.findOne({ _id: id, ...scope }).session(session);
  if (!appointment) throw new HttpError(404, 'Appointment not found');
  return appointment;
}

async function saveAppointment(actor, appointment, session) {
  await appointment.save({ session });
  await recordAudit({ actor, action: 'update', recordType: 'Appointment', recordId: appointment._id }, session);
  await appointment.populate(POPULATE);
  return toPublicAppointment(appointment);
}

// Moves the same record, so the old slot is freed exactly when the new one is taken.
export function rescheduleAppointment(actor, id, { date, start }) {
  return rejectDuplicates(DUPLICATES, () =>
    withTransaction(async (session) => {
      const appointment = await findAppointment(id, {}, session);
      if (appointment.status !== 'scheduled') {
        throw new HttpError(409, 'Only a scheduled appointment can be rescheduled');
      }
      const query = { doctorId: appointment.doctor, date, appointmentId: id };
      const slot = await requireFreeSlot(query, start, session);
      appointment.set({ date, ...slot });
      return saveAppointment(actor, appointment, session);
    }),
  );
}

export async function changeStatus(actor, id, { status, reason }) {
  const scope = await visibleTo(actor);
  return withTransaction(async (session) => {
    const appointment = await findAppointment(id, scope, session);
    if (!nextStatuses(appointment).includes(status)) {
      const label = (value) => value.replace('_', ' ');
      throw new HttpError(
        409,
        `This appointment is ${label(appointment.status)} and cannot be changed to ${label(status)} now`,
      );
    }
    appointment.status = status;
    if (status === 'cancelled') appointment.set({ holdsSlot: false, cancelReason: reason });
    return saveAppointment(actor, appointment, session);
  });
}

// Active doctors with only what is needed to choose one.
export async function listDoctorChoices({ q, page, limit }) {
  const result = await listDoctors({ q, page, limit, activeOnly: true });
  return {
    ...result,
    items: result.items.map(({ id, employee, specialization, department }) => ({
      id,
      fullName: employee.fullName,
      specialization,
      department: department.name,
    })),
  };
}
