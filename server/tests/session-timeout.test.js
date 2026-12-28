import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditLog } from '../src/models/AuditLog.js';
import { client, makeUser, resetData, signedIn, startTestApp, stopTestApp } from './helpers.js';

const MINUTE = 60 * 1000;
const passTime = (minutes) => vi.setSystemTime(Date.now() + minutes * MINUTE);

let app;
beforeAll(async () => {
  app = await startTestApp('timeout');
});
afterAll(stopTestApp);
beforeEach(async () => {
  await resetData();
  await makeUser('nina');
  vi.useFakeTimers({ toFake: ['Date'] });
});
afterEach(() => vi.useRealTimers());

describe('session timeout', () => {
  it('keeps the session while there is activity within 15 minutes', async () => {
    const c = await signedIn(app, 'nina');
    for (let i = 0; i < 4; i++) {
      passTime(14);
      expect((await c.post('/api/auth/ping')).status).toBe(204);
    }
  });

  it('ends the session after 15 minutes without activity and logs it once', async () => {
    const c = await signedIn(app, 'nina');
    passTime(15);

    const res = await c.get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('SESSION_EXPIRED');
    expect((await c.get('/api/auth/me')).status).toBe(401);
    expect(await AuditLog.countDocuments({ action: 'logout', username: 'nina' })).toBe(1);
  });

  it('refuses a change attempted with an expired session, then allows a new login', async () => {
    const c = await signedIn(app, 'nina');
    passTime(16);

    const res = await c.post('/api/auth/password', { currentPassword: 'a', newPassword: 'Another123' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('SESSION_EXPIRED');

    const again = await client(app);
    expect((await again.login('nina')).status).toBe(200);
  });
});
