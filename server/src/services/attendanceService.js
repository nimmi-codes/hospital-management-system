import { Attendance } from '../models/Attendance.js';
import { Employee } from '../models/Employee.js';
import { rejectDuplicates } from '../utils/duplicate.js';
import { HttpError } from '../utils/errors.js';
import { paginate } from '../utils/pagination.js';
import { today } from '../utils/time.js';
import { withTransaction } from '../utils/transaction.js';
import { recordAudit } from './auditService.js';
import { findEmployeeIds } from './employeeService.js';

const DUPLICATES = { employee: ['date', 'Attendance is already recorded for this employee on that day'] };
const POPULATE = { path: 'employee', select: 'fullName employeeNumber' };

const toPublicAttendance = (a) => ({
  id: String(a._id),
  employee: {
    id: String(a.employee._id),
    fullName: a.employee.fullName,
    employeeNumber: a.employee.employeeNumber,
  },
  date: a.date,
  status: a.status,
});

export async function listAttendance({ q, page, limit, date }) {
  const filter = {};
  if (date) filter.date = date;
  if (q) filter.employee = { $in: await findEmployeeIds(q) };
  const result = await paginate(Attendance, filter, { page, limit }, { sort: { date: -1, _id: -1 }, populate: POPULATE });
  return { ...result, items: result.items.map(toPublicAttendance) };
}

export function createAttendance(actor, { employeeId, date, status }) {
  if (date > today()) {
    const message = 'Attendance cannot be recorded for a future date';
    throw new HttpError(400, message, { code: 'VALIDATION', fields: { date: message } });
  }
  return rejectDuplicates(DUPLICATES, () =>
    withTransaction(async (session) => {
      const employee = await Employee.findById(employeeId).session(session);
      if (!employee?.active) {
        const message = 'Choose an active employee';
        throw new HttpError(400, message, { code: 'VALIDATION', fields: { employeeId: message } });
      }
      const [record] = await Attendance.create([{ employee: employeeId, date, status }], { session });
      await recordAudit({ actor, action: 'create', recordType: 'Attendance', recordId: record._id }, session);
      await record.populate(POPULATE);
      return toPublicAttendance(record);
    }),
  );
}

export function updateAttendance(actor, id, { status }) {
  return withTransaction(async (session) => {
    const record = await Attendance.findById(id).session(session);
    if (!record) throw new HttpError(404, 'Attendance record not found');
    record.status = status;
    await record.save({ session });
    await recordAudit({ actor, action: 'update', recordType: 'Attendance', recordId: id }, session);
    await record.populate(POPULATE);
    return toPublicAttendance(record);
  });
}
