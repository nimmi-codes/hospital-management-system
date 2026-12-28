import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as auth from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';

export function authRoutes({ loginRateLimit }) {
  const router = Router();

  // Per-address limit on top of the per-username lockout, against password spraying.
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: loginRateLimit,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many failed attempts. Try again later.', code: 'LOCKED' },
  });

  router.get('/csrf', auth.getCsrfToken);
  router.post('/login', loginLimiter, auth.login);
  router.post('/logout', requireAuth, auth.logout);
  router.get('/me', requireAuth, auth.me);
  router.post('/ping', requireAuth, auth.ping);
  router.post('/password', requireAuth, auth.changePassword);
  return router;
}
