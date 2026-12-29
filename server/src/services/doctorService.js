import { Doctor, WEEK_DAYS } from '../models/Doctor.js';
import { Employee } from '../models/Employee.js';
import { rejectDuplicates } from '../utils/duplicate.js';
import { HttpError } from '../utils/errors.js';
import { paginate, searchFilter } from '../utils/pagination.js';
import { toTime } from '../utils/time.js';
import { withTransaction } from '../utils/transaction.js';
import { recordAudit } from './auditService.js';
import { requireActiveDepartment } from './departmentService.js';
import { findEmployeeIds } from './employeeService.js';

const DUPLICATES = { employee: ['employeeId', 'That employee already has a doctor record'] };

const POPULATE = [
  { path: 'employee', select: 'fullName employeeNumber' },
  { path: 'department', select: 'name' },
];

const toPublicDoctor = (d) => ({
  id: String(d._id),
  employee: {
    id: String(d.employee._id),
    fullName: d.employee.fullName,
    employeeNumber: d.employee.employeeNumber,
  },
  specialization: d.specialization,
  department: { id: String(d.department._id), name: d.department.name },
  consultationFeeCents: d.consultationFeeCents,
  schedule: d.schedule.map((p) => ({
    day: p.day,
    start: toTime(p.startMinute),
    end: toTime(p.endMinute),
    slotMinutes: p.slotMinutes,
  })),
  active: d.active,
});

export async function listDoctors({ q, page, limit, activeOnly }) {
  const filter = searchFilter(q, ['specialization']);
  if (activeOnly) filter.active = true;
  if (q) filter.$or.push({ employee: { $in: await findEmployeeIds(q) } });
  const result = await paginate(Doctor, filter, { page, limit }, { sort: { createdAt: -1, _id: -1 }, populate: POPULATE });
  return { ...result, items: result.items.map(toPublicDoctor) };
}

// The doctor record behind a user account, or null.
export async function findOwnDoctor(user) {
  const employee = await Employee.findOne({ user: user._id });
  return employee && Doctor.findOne({ employee: employee._id });
}

export async function requireOwnDoctor(user) {
  const doctor = await findOwnDoctor(user);
  if (doctor) return doctor;
  throw new HttpError(403, 'Your account is not linked to a doctor record. Ask the Administrator to link it.', {
    code: 'NO_DOCTOR_RECORD',
  });
}

async function requireActiveEmployee(id, session) {
  const employee = await Employee.findById(id).session(session);
  if (!employee?.active) {
    const message = 'Choose an active employee';
    throw new HttpError(400, message, { code: 'VALIDATION', fields: { employeeId: message } });
  }
}

export function createDoctor(actor, { employeeId, departmentId, consultationFee, specialization }) {
  return rejectDuplicates(DUPLICATES, () =>
    withTransaction(async (session) => {
      await requireActiveEmployee(employeeId, session);
      await requireActiveDepartment(departmentId, session);
      const [doctor] = await Doctor.create(
        [{ employee: employeeId, department: departmentId, consultationFeeCents: consultationFee, specialization }],
        { session },
      );
      await recordAudit({ actor, action: 'create', recordType: 'Doctor', recordId: doctor._id }, session);
      await doctor.populate(POPULATE);
      return toPublicDoctor(doctor);
    }),
  );
}

async function findDoctor(id, session) {
  const doctor = await Doctor.findById(id).session(session);
  if (!doctor) throw new HttpError(404, 'Doctor not found');
  return doctor;
}

async function saveDoctor(actor, doctor, session) {
  await doctor.save({ session });
  await recordAudit({ actor, action: 'update', recordType: 'Doctor', recordId: doctor._id }, session);
  await doctor.populate(POPULATE);
  return toPublicDoctor(doctor);
}

export function updateDoctor(actor, id, { departmentId, consultationFee, ...changes }) {
  return withTransaction(async (session) => {
    const doctor = await findDoctor(id, session);
    if (changes.active === true && !doctor.active) await requireActiveEmployee(doctor.employee, session);
    if (departmentId && departmentId !== String(doctor.department)) {
      await requireActiveDepartment(departmentId, session);
      doctor.department = departmentId;
    }
    if (consultationFee !== undefined) doctor.consultationFeeCents = consultationFee;
    doctor.set(changes);
    return saveDoctor(actor, doctor, session);
  });
}

// Sorts the week and rejects periods on one day that share any time.
// Periods that only touch, such as 09:00-12:00 and 12:00-15:00, are allowed.
function sortWithoutOverlaps(periods) {
  const sorted = [...periods].sort(
    (a, b) => WEEK_DAYS.indexOf(a.day) - WEEK_DAYS.indexOf(b.day) || a.start - b.start,
  );
  sorted.forEach((next, i) => {
    const previous = sorted[i - 1];
    if (previous?.day === next.day && next.start < previous.end) {
      const range = (p) => `${toTime(p.start)}-${toTime(p.end)}`;
      const day = next.day[0].toUpperCase() + next.day.slice(1);
      const message = `${day}: ${range(previous)} overlaps ${range(next)}`;
      throw new HttpError(400, message, { code: 'VALIDATION', fields: { schedule: message } });
    }
  });
  return sorted;
}

// The whole week is saved at once, so it is always checked as a whole.
export function saveSchedule(actor, id, periods) {
  const schedule = sortWithoutOverlaps(periods).map(({ day, start, end, slotMinutes }) => ({
    day,
    startMinute: start,
    endMinute: end,
    slotMinutes,
  }));
  return withTransaction(async (session) => {
    const doctor = await findDoctor(id, session);
    doctor.schedule = schedule;
    return saveDoctor(actor, doctor, session);
  });
}
