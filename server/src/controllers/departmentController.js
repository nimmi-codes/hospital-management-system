import { createDepartment, listDepartments, updateDepartment } from '../services/departmentService.js';
import {
  createDepartmentSchema,
  departmentListSchema,
  idSchema,
  updateDepartmentSchema,
} from '../validators/staffSchemas.js';
import { validate } from '../validators/validate.js';

export async function getDepartments(req, res) {
  res.json(await listDepartments(validate(departmentListSchema, req.query)));
}

export async function postDepartment(req, res) {
  const department = await createDepartment(req.user, validate(createDepartmentSchema, req.body));
  res.status(201).json({ department });
}

export async function patchDepartment(req, res) {
  const id = validate(idSchema, req.params.id);
  res.json({ department: await updateDepartment(req.user, id, validate(updateDepartmentSchema, req.body)) });
}
