import { createLeave, listLeave, updateLeave } from '../services/leaveService.js';
import { createLeaveSchema, idSchema, leaveListSchema, updateLeaveSchema } from '../validators/staffSchemas.js';
import { validate } from '../validators/validate.js';

export async function getLeave(req, res) {
  res.json(await listLeave(validate(leaveListSchema, req.query)));
}

export async function postLeave(req, res) {
  const leave = await createLeave(req.user, validate(createLeaveSchema, req.body));
  res.status(201).json({ leave });
}

export async function patchLeave(req, res) {
  const id = validate(idSchema, req.params.id);
  res.json({ leave: await updateLeave(req.user, id, validate(updateLeaveSchema, req.body)) });
}
