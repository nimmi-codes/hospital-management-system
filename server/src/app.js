import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import MongoStore from 'connect-mongo';
import express from 'express';
import session from 'express-session';
import { config } from './config/env.js';
import { SESSION_COOKIE } from './config/security.js';
import { loadUser } from './middleware/auth.js';
import { csrfProtection } from './middleware/csrf.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiRoutes } from './routes/index.js';
import { SESSION_COLLECTION } from './services/sessionService.js';

const clientDist = fileURLToPath(new URL('../../client/dist', import.meta.url));

export function createApp({
  mongoClient,
  sessionSecret = config.sessionSecret,
  isProduction = config.isProduction,
  loginRateLimit = 30,
}) {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);

  app.use(
    '/api',
    express.json({ limit: '100kb' }),
    session({
      name: SESSION_COOKIE,
      secret: sessionSecret,
      resave: false,
      saveUninitialized: false,
      // No maxAge: a browser-session cookie. The 15-minute idle limit is enforced
      // on the server (middleware/auth.js).
      cookie: { httpOnly: true, sameSite: 'strict', secure: isProduction },
      store: MongoStore.create({
        client: mongoClient,
        collectionName: SESSION_COLLECTION,
        // Only for cleaning up abandoned sessions.
        ttl: 24 * 60 * 60,
        stringify: false,
      }),
    }),
    (req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    },
    loadUser,
    csrfProtection,
    apiRoutes({ loginRateLimit }),
  );

  if (isProduction && fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
