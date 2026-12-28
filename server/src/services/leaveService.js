import { Employee } from '../models/Employee.js';
import { Leave } from '../models/Leave.js';
import { HttpError } from '../utils/errors.js';
import { paginate } from '../utils/pagination.js';
import { withTransaction } from '../utils/transaction.js';
import { recordAudit } from './auditService.js';
import { findEmployeeIds } from './employeeService.js';

const POPULATE = { path: 'employee', select: 'fullName employeeNumber' };

const toPublicLeave = (l) => ({
  id: String(l._id),
  employee: {
    id: String(l.employee._id),
    fullName: l.employee.fullName,
    employeeNumber: l.employee.employeeNumber,
  },
  startDate: l.startDate,
  endDate: l.endDate,
  type: l.type,
  reason: l.reason,
  status: l.status,
});

export async function listLeave({ q, page, limit, status }) {
  const filter = {};
  if (status) filter.status = status;
  if (q) filter.employee = { $in: await findEmployeeIds(q) };
  const result = await paginate(Leave, filter, { page, limit }, { sort: { startDate: -1, _id: -1 }, populate: POPULATE });
  return { ...result, items: result.items.map(toPublicLeave) };
}

const fail = (field, message, status = 400) => {
  throw new HttpError(status, message, { code: 'VALIDATION', fields: { [field]: message } });
};

// Writing to the employee first makes concurrent leave changes for the same
// person conflict, so MongoDB retries one of them after the other has finished.
const lockEmployee = (id, session) =>
  Employee.findByIdAndUpdate(id, { $inc: { leaveRevision: 1 } }, { session });

// Rejected leave does not take up any dates.
async function checkDates(leave, session) {
  if (leave.endDate < leave.startDate) fail('endDate', 'End date cannot be before the start date');
  if (leave.status === 'rejected') return;

  const other = await Leave.findOne({
    _id: { $ne: leave._id },
    employee: leave.employee,
    status: { $ne: 'rejected' },
    startDate: { $lte: leave.endDate },
    endDate: { $gte: leave.startDate },
  }).session(session);
  if (other) {
    fail('startDate', `Overlaps ${other.status} leave from ${other.startDate} to ${other.endDate}`, 409);
  }
}

export function createLeave(actor, { employeeId, ...data }) {
  return withTransaction(async (session) => {
    const employee = await lockEmployee(employeeId, session);
    if (!employee?.active) fail('employeeId', 'Choose an active employee');

    const leave = new Leave({ ...data, employee: employeeId });
    await checkDates(leave, session);
    await leave.save({ session });
    await recordAudit({ actor, action: 'create', recordType: 'Leave', recordId: leave._id }, session);
    await leave.populate(POPULATE);
    return toPublicLeave(leave);
  });
}

export function updateLeave(actor, id, changes) {
  return withTransaction(async (session) => {
    const leave = await Leave.findById(id).session(session);
    if (!leave) throw new HttpError(404, 'Leave record not found');
    await lockEmployee(leave.employee, session);
    leave.set(changes);
    await checkDates(leave, session);
    await leave.save({ session });
    await recordAudit({ actor, action: 'update', recordType: 'Leave', recordId: id }, session);
    await leave.populate(POPULATE);
    return toPublicLeave(leave);
  });
}
