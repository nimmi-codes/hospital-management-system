import crypto from 'node:crypto';
import { HttpError } from '../utils/errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function matches(sent, expected) {
  if (!sent || !expected) return false;
  const a = Buffer.from(sent);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Synchronizer token: every state-changing request, including login, must send
// the token stored in its session.
export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  if (req.authFailure) throw req.authFailure;
  if (matches(req.get('x-csrf-token'), req.session.csrfToken)) return next();
  throw new HttpError(403, 'Security check failed. Please refresh the page and try again.', { code: 'CSRF' });
}
