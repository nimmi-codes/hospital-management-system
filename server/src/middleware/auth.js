import { SESSION_IDLE_MS } from '../config/security.js';
import { User } from '../models/User.js';
import { endUserSession } from '../services/sessionService.js';
import { HttpError } from '../utils/errors.js';

// Attaches req.user for a valid session. An idle or revoked session is ended
// here and remembered in req.authFailure.
export async function loadUser(req, res, next) {
  const { userId, lastActivity, sessionVersion } = req.session;
  if (!userId) return next();

  const user = await User.findById(userId).populate('role');
  if (Date.now() - lastActivity >= SESSION_IDLE_MS) {
    await endUserSession(req, user);
    req.authFailure = new HttpError(401, 'Your session expired. Please log in again.', { code: 'SESSION_EXPIRED' });
  } else if (!user || !user.active || user.sessionVersion !== sessionVersion) {
    await endUserSession(req, user);
    req.authFailure = new HttpError(401, 'Your session has ended. Please log in again.', { code: 'SESSION_ENDED' });
  } else {
    req.session.lastActivity = Date.now();
    req.user = user;
  }
  next();
}

export function requireAuth(req, res, next) {
  if (req.user) return next();
  throw req.authFailure ?? new HttpError(401, 'Please log in to continue', { code: 'UNAUTHENTICATED' });
}

// Blocks everything else until a reset password has been changed.
export function requirePasswordChanged(req, res, next) {
  if (!req.user.mustChangePassword) return next();
  throw new HttpError(403, 'You must change your password before continuing', { code: 'PASSWORD_CHANGE_REQUIRED' });
}

// Allows a user who has at least one of the permissions.
export function requirePermission(...permissions) {
  return [
    requireAuth,
    requirePasswordChanged,
    (req, res, next) => {
      if (permissions.some((p) => req.user.role.permissions.includes(p))) return next();
      throw new HttpError(403, 'You do not have permission to do this', { code: 'FORBIDDEN' });
    },
  ];
}
