import { config } from '../config/env.js';
import { SESSION_COOKIE, SESSION_IDLE_MINUTES } from '../config/security.js';
import { authenticate, changeOwnPassword } from '../services/authService.js';
import { recordAudit } from '../services/auditService.js';
import { endUserSession, newToken, startUserSession } from '../services/sessionService.js';
import { toPublicUser } from '../services/userService.js';
import { changePasswordSchema, loginSchema } from '../validators/schemas.js';
import { validate } from '../validators/validate.js';

const signedInResponse = (req, user) => ({
  user: { ...toPublicUser(user), permissions: user.role.permissions },
  csrfToken: req.session.csrfToken,
  sessionTimeoutMinutes: SESSION_IDLE_MINUTES,
  timezone: config.timezone,
  currency: config.currency,
});

export function getCsrfToken(req, res) {
  req.session.csrfToken ??= newToken();
  res.json({ csrfToken: req.session.csrfToken });
}

export async function login(req, res) {
  const user = await authenticate(validate(loginSchema, req.body));
  await startUserSession(req, user);
  await recordAudit({ actor: user, action: 'login', recordType: 'User', recordId: user._id });
  res.json(signedInResponse(req, user));
}

export async function logout(req, res) {
  await endUserSession(req, req.user);
  res.clearCookie(SESSION_COOKIE).status(204).end();
}

export function me(req, res) {
  res.json(signedInResponse(req, req.user));
}

// Keeps the session alive while the user is active without making other requests.
export function ping(req, res) {
  res.status(204).end();
}

export async function changePassword(req, res) {
  const user = await changeOwnPassword(req.user, validate(changePasswordSchema, req.body));
  // Keeps this browser signed in; all other sessions of the user stop working.
  await startUserSession(req, user);
  res.json(signedInResponse(req, user));
}
