import { z } from 'zod';
import { Role } from '../models/Role.js';
import { User } from '../models/User.js';
import { newPassword, username } from '../validators/schemas.js';
import { validate } from '../validators/validate.js';
import { createUser } from './userService.js';

// Creates the first Administrator. Does nothing if one already exists.
export async function seedAdmin(adminUsername, password) {
  const role = await Role.findOne({ key: 'administrator' });
  if (await User.exists({ role: role._id })) return false;

  const input = validate(z.object({ username, password: newPassword }), {
    username: adminUsername,
    password,
  });
  await createUser(
    null,
    { ...input, fullName: 'System Administrator', role: 'administrator' },
    { mustChangePassword: false },
  );
  return true;
}
