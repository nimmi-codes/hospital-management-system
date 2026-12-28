import { Doctor } from '../models/Doctor.js';
import { Employee } from '../models/Employee.js';
import { User } from '../models/User.js';
import { rejectDuplicates } from '../utils/duplicate.js';
import { HttpError } from '../utils/errors.js';
import { paginate, searchFilter } from '../utils/pagination.js';
import { withTransaction } from '../utils/transaction.js';
import { recordAudit } from './auditService.js';
import { requireActiveDepartment } from './departmentService.js';

const DUPLICATES = {
  employeeNumber: ['employeeNumber', 'That employee number is already in use'],
  user: ['userId', 'That user account is already linked to another employee'],
};

const POPULATE = [
  { path: 'department', select: 'name' },
  { path: 'user', select: 'username' },
];

const toPublicEmployee = (e) => ({
  id: String(e._id),
  employeeNumber: e.employeeNumber,
  fullName: e.fullName,
  jobTitle: e.jobTitle,
  department: { id: String(e.department._id), name: e.department.name },
  phone: e.phone,
  email: e.email,
  user: e.user ? { id: String(e.user._id), username: e.user.username } : null,
  active: e.active,
});

export async function listEmployees({ q, page, limit, activeOnly }) {
  const filter = searchFilter(q, ['fullName', 'employeeNumber']);
  if (activeOnly === 'true') filter.active = true;
  const result = await paginate(Employee, filter, { page, limit }, { sort: { fullName: 1, _id: 1 }, populate: POPULATE });
  return { ...result, items: result.items.map(toPublicEmployee) };
}

// IDs of employees whose name or number matches, for searching related lists.
export const findEmployeeIds = (q) => Employee.find(searchFilter(q, ['fullName', 'employeeNumber'])).distinct('_id');

async function requireUser(id, session) {
  if (await User.exists({ _id: id }).session(session)) return;
  const message = 'Choose an existing user account';
  throw new HttpError(400, message, { code: 'VALIDATION', fields: { userId: message } });
}

export function createEmployee(actor, { departmentId, userId, ...data }) {
  return rejectDuplicates(DUPLICATES, () =>
    withTransaction(async (session) => {
      await requireActiveDepartment(departmentId, session);
      if (userId) await requireUser(userId, session);
      const [employee] = await Employee.create([{ ...data, department: departmentId, user: userId }], { session });
      await recordAudit({ actor, action: 'create', recordType: 'Employee', recordId: employee._id }, session);
      await employee.populate(POPULATE);
      return toPublicEmployee(employee);
    }),
  );
}

export function updateEmployee(actor, id, { departmentId, userId, ...changes }) {
  return rejectDuplicates(DUPLICATES, () =>
    withTransaction(async (session) => {
      const employee = await Employee.findById(id).session(session);
      if (!employee) throw new HttpError(404, 'Employee not found');

      // An unchanged department may have been deactivated since; keep it.
      if (departmentId && departmentId !== String(employee.department)) {
        await requireActiveDepartment(departmentId, session);
        employee.department = departmentId;
      }
      if (userId !== undefined) {
        if (userId) await requireUser(userId, session);
        employee.user = userId;
      }
      employee.set(changes);
      await employee.save({ session });
      await recordAudit({ actor, action: 'update', recordType: 'Employee', recordId: id }, session);

      // A deactivated employee can no longer be an active doctor.
      if (changes.active === false) {
        const doctor = await Doctor.findOneAndUpdate(
          { employee: id, active: true },
          { active: false },
          { session },
        );
        if (doctor) {
          await recordAudit({ actor, action: 'update', recordType: 'Doctor', recordId: doctor._id }, session);
        }
      }
      await employee.populate(POPULATE);
      return toPublicEmployee(employee);
    }),
  );
}
