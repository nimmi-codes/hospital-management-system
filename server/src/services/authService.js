import { User } from '../models/User.js';
import { HttpError } from '../utils/errors.js';
import { withTransaction } from '../utils/transaction.js';
import { clearAttempts, consumeAttempt } from './attemptService.js';
import { recordAudit } from './auditService.js';
import { hashPassword, verifyPassword } from './passwordService.js';

// Compared against when the username does not exist, to keep timing similar.
let dummyHash;

export async function authenticate({ username, password }) {
  await consumeAttempt(`login:${username}`);

  const user = await User.findOne({ username }).select('+passwordHash').populate('role');
  dummyHash ??= await hashPassword('not-a-real-password');
  const matches = await verifyPassword(password, user?.passwordHash ?? dummyHash);

  if (!user || !matches || !user.active) {
    throw new HttpError(401, 'Invalid username or password', { code: 'BAD_CREDENTIALS' });
  }

  await clearAttempts(`login:${username}`);
  return user;
}

export async function changeOwnPassword(actor, { currentPassword, newPassword }) {
  const key = `password:${actor._id}`;
  await consumeAttempt(key);

  const { passwordHash } = await User.findById(actor._id).select('+passwordHash');
  if (!(await verifyPassword(currentPassword, passwordHash))) {
    const message = 'Current password is incorrect';
    throw new HttpError(400, message, { code: 'VALIDATION', fields: { currentPassword: message } });
  }
  if (currentPassword === newPassword) {
    const message = 'The new password must be different from the current one';
    throw new HttpError(400, message, { code: 'VALIDATION', fields: { newPassword: message } });
  }

  const hash = await hashPassword(newPassword);
  return withTransaction(async (session) => {
    const user = await User.findByIdAndUpdate(
      actor._id,
      { passwordHash: hash, mustChangePassword: false, $inc: { sessionVersion: 1 } },
      { returnDocument: 'after', session },
    ).populate('role');
    await clearAttempts(key, session);
    await recordAudit({ actor, action: 'update', recordType: 'User', recordId: actor._id }, session);
    return user;
  });
}
