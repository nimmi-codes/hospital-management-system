import { Role } from '../models/Role.js';
import { User } from '../models/User.js';
import { HttpError } from '../utils/errors.js';
import { escapeRegex, paginate } from '../utils/pagination.js';
import { withTransaction } from '../utils/transaction.js';
import { clearAttempts } from './attemptService.js';
import { recordAudit } from './auditService.js';
import { hashPassword } from './passwordService.js';

export const toPublicUser = (user) => ({
  id: String(user._id),
  username: user.username,
  fullName: user.fullName,
  role: { key: user.role.key, name: user.role.name },
  active: user.active,
  mustChangePassword: user.mustChangePassword,
});

export async function listUsers({ q, page, limit }) {
  const filter = {};
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ username: pattern }, { fullName: pattern }];
  }
  const result = await paginate(User, filter, { page, limit }, { sort: { username: 1 }, populate: 'role' });
  return { ...result, items: result.items.map(toPublicUser) };
}

async function findRole(key) {
  const role = await Role.findOne({ key });
  if (!role) throw new HttpError(400, 'Choose a valid role');
  return role;
}

async function findUser(id, session) {
  const user = await User.findById(id).session(session ?? null).populate('role');
  if (!user) throw new HttpError(404, 'User not found');
  return user;
}

const duplicateUsername = () =>
  new HttpError(409, 'That username is already taken', {
    code: 'VALIDATION',
    fields: { username: 'That username is already taken' },
  });

export async function createUser(actor, { username, fullName, role, password }, { mustChangePassword = true } = {}) {
  const roleDoc = await findRole(role);
  const passwordHash = await hashPassword(password);
  if (await User.exists({ username })) throw duplicateUsername();

  try {
    return await withTransaction(async (session) => {
      const [user] = await User.create(
        [{ username, fullName, role: roleDoc._id, passwordHash, mustChangePassword }],
        { session },
      );
      await recordAudit({ actor, action: 'create', recordType: 'User', recordId: user._id }, session);
      return toPublicUser({ ...user.toObject(), role: roleDoc });
    });
  } catch (error) {
    if (error.code === 11000) throw duplicateUsername();
    throw error;
  }
}

export async function updateUser(actor, id, changes) {
  const roleDoc = changes.role ? await findRole(changes.role) : null;

  return withTransaction(async (session) => {
    const user = await findUser(id, session);
    if (user._id.equals(actor._id)) {
      if (changes.active === false) throw new HttpError(400, 'You cannot deactivate your own account');
      if (roleDoc && roleDoc.key !== user.role.key) throw new HttpError(400, 'You cannot change your own role');
    }
    if (changes.fullName !== undefined) user.fullName = changes.fullName;
    if (roleDoc) user.role = roleDoc;
    if (changes.active !== undefined) {
      if (user.active && !changes.active) user.sessionVersion += 1;
      user.active = changes.active;
    }
    await user.save({ session });
    await recordAudit({ actor, action: 'update', recordType: 'User', recordId: user._id }, session);
    return toPublicUser(user);
  });
}

export async function resetPassword(actor, id, password) {
  if (String(actor._id) === id) {
    throw new HttpError(400, 'Use "Change password" to change your own password');
  }
  const passwordHash = await hashPassword(password);

  return withTransaction(async (session) => {
    const user = await findUser(id, session);
    user.passwordHash = passwordHash;
    user.mustChangePassword = true;
    user.sessionVersion += 1;
    await user.save({ session });
    await clearAttempts(`login:${user.username}`, session);
    await recordAudit({ actor, action: 'update', recordType: 'User', recordId: user._id }, session);
    return toPublicUser(user);
  });
}
