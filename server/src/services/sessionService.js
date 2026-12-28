import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { recordAudit } from './auditService.js';

export const SESSION_COLLECTION = 'sessions';

export const newToken = () => crypto.randomBytes(32).toString('hex');

const promisify = (session, method) =>
  new Promise((resolve, reject) => session[method]((error) => (error ? reject(error) : resolve())));

export const regenerateSession = (req) => promisify(req.session, 'regenerate');
export const saveSession = (req) => promisify(req.session, 'save');

// Starts a fresh signed-in session (new session ID and CSRF token).
export async function startUserSession(req, user) {
  await regenerateSession(req);
  req.session.userId = String(user._id);
  req.session.sessionVersion = user.sessionVersion;
  req.session.lastActivity = Date.now();
  req.session.csrfToken = newToken();
  await saveSession(req);
}

// Ends the stored session. Only the request that actually removes it writes
// the logout entry, so several open tabs do not log the same logout twice.
export async function endUserSession(req, actor) {
  const { deletedCount } = await mongoose.connection
    .collection(SESSION_COLLECTION)
    .deleteOne({ _id: req.sessionID });
  if (deletedCount && actor) {
    await recordAudit({ actor, action: 'logout', recordType: 'User', recordId: actor._id });
  }
  await regenerateSession(req);
}
