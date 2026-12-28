import { LOCKOUT_MINUTES, MAX_LOGIN_ATTEMPTS } from '../config/security.js';
import { LoginAttempt } from '../models/LoginAttempt.js';
import { HttpError } from '../utils/errors.js';

// Counts the attempt before the password is checked, in one atomic update, so
// that parallel guesses cannot slip past the limit. Unknown usernames are
// counted too, so a lockout does not reveal which accounts exist.
export async function consumeAttempt(key) {
  const now = new Date();
  const until = new Date(now.getTime() + LOCKOUT_MINUTES * 60 * 1000);
  const expired = { $lte: [{ $ifNull: ['$expiresAt', now] }, now] };

  const entry = await LoginAttempt.findOneAndUpdate(
    { key },
    [
      { $set: { count: { $cond: [expired, 1, { $add: ['$count', 1] }] } } },
      // The lock period restarts when the last allowed attempt is used.
      {
        $set: {
          expiresAt: {
            $cond: [{ $in: ['$count', [1, MAX_LOGIN_ATTEMPTS]] }, until, '$expiresAt'],
          },
        },
      },
    ],
    { upsert: true, returnDocument: 'after', updatePipeline: true },
  );

  if (entry.count > MAX_LOGIN_ATTEMPTS) {
    throw new HttpError(429, `Too many failed attempts. Try again in ${LOCKOUT_MINUTES} minutes.`, {
      code: 'LOCKED',
    });
  }
}

export function clearAttempts(key, session) {
  return LoginAttempt.deleteOne({ key }, session ? { session } : {});
}
