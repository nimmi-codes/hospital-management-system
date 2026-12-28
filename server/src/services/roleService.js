import { ROLES } from '../config/roles.js';
import { Role } from '../models/Role.js';

export async function syncRoles() {
  await Role.bulkWrite(
    ROLES.map(({ key, name, permissions }) => ({
      updateOne: { filter: { key }, update: { $set: { name, permissions } }, upsert: true },
    })),
  );
}

export async function listRoles() {
  const roles = await Role.find().lean();
  const order = ROLES.map((r) => r.key);
  return roles
    .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
    .map(({ key, name }) => ({ key, name }));
}
