import { createEmployee, listEmployees, updateEmployee } from '../services/employeeService.js';
import {
  createEmployeeSchema,
  employeeListSchema,
  idSchema,
  updateEmployeeSchema,
} from '../validators/staffSchemas.js';
import { validate } from '../validators/validate.js';

export async function getEmployees(req, res) {
  res.json(await listEmployees(validate(employeeListSchema, req.query)));
}

export async function postEmployee(req, res) {
  const employee = await createEmployee(req.user, validate(createEmployeeSchema, req.body));
  res.status(201).json({ employee });
}

export async function patchEmployee(req, res) {
  const id = validate(idSchema, req.params.id);
  res.json({ employee: await updateEmployee(req.user, id, validate(updateEmployeeSchema, req.body)) });
}
