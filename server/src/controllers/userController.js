import { listRoles } from '../services/roleService.js';
import { createUser, listUsers, resetPassword, updateUser } from '../services/userService.js';
import {
  createUserSchema,
  idSchema,
  resetPasswordSchema,
  updateUserSchema,
  userListSchema,
} from '../validators/schemas.js';
import { validate } from '../validators/validate.js';

export async function getRoles(req, res) {
  res.json({ items: await listRoles() });
}

export async function getUsers(req, res) {
  res.json(await listUsers(validate(userListSchema, req.query)));
}

export async function postUser(req, res) {
  const user = await createUser(req.user, validate(createUserSchema, req.body));
  res.status(201).json({ user });
}

export async function patchUser(req, res) {
  const id = validate(idSchema, req.params.id);
  res.json({ user: await updateUser(req.user, id, validate(updateUserSchema, req.body)) });
}

export async function postResetPassword(req, res) {
  const id = validate(idSchema, req.params.id);
  const { password } = validate(resetPasswordSchema, req.body);
  res.json({ user: await resetPassword(req.user, id, password) });
}
