import { Department } from '../models/Department.js';
import { rejectDuplicates } from '../utils/duplicate.js';
import { HttpError } from '../utils/errors.js';
import { paginate, searchFilter } from '../utils/pagination.js';
import { withTransaction } from '../utils/transaction.js';
import { recordAudit } from './auditService.js';

const DUPLICATES = { nameKey: ['name', 'A department with that name already exists'] };

export const toPublicDepartment = (d) => ({
  id: String(d._id),
  name: d.name,
  description: d.description,
  active: d.active,
});

export async function listDepartments({ q, page, limit, activeOnly }) {
  const filter = searchFilter(q, ['name']);
  if (activeOnly === 'true') filter.active = true;
  const result = await paginate(Department, filter, { page, limit }, { sort: { nameKey: 1 } });
  return { ...result, items: result.items.map(toPublicDepartment) };
}

// Used when assigning a department: it must exist and be in use.
export async function requireActiveDepartment(id, session) {
  const department = await Department.findById(id).session(session);
  if (!department?.active) {
    const message = 'Choose an active department';
    throw new HttpError(400, message, { code: 'VALIDATION', fields: { departmentId: message } });
  }
  return department;
}

export function createDepartment(actor, data) {
  return rejectDuplicates(DUPLICATES, () =>
    withTransaction(async (session) => {
      const [department] = await Department.create([{ ...data, nameKey: data.name.toLowerCase() }], { session });
      await recordAudit({ actor, action: 'create', recordType: 'Department', recordId: department._id }, session);
      return toPublicDepartment(department);
    }),
  );
}

export function updateDepartment(actor, id, changes) {
  return rejectDuplicates(DUPLICATES, () =>
    withTransaction(async (session) => {
      const department = await Department.findById(id).session(session);
      if (!department) throw new HttpError(404, 'Department not found');
      department.set(changes);
      department.nameKey = department.name.toLowerCase();
      await department.save({ session });
      await recordAudit({ actor, action: 'update', recordType: 'Department', recordId: id }, session);
      return toPublicDepartment(department);
    }),
  );
}
