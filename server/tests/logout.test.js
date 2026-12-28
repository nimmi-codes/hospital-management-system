import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AuditLog } from '../src/models/AuditLog.js';
import { makeUser, resetData, signedIn, startTestApp, stopTestApp } from './helpers.js';

let app;
beforeAll(async () => {
  app = await startTestApp('logout');
});
afterAll(stopTestApp);
beforeEach(async () => {
  await resetData();
  await makeUser('nina');
});

describe('logout', () => {
  it('ends the session so the old cookie no longer works', async () => {
    const c = await signedIn(app, 'nina');
    const oldCookie = c.agent.jar.getCookies({ path: '/', domain: '127.0.0.1', secure: false, script: false }).toValueString();
    expect(oldCookie).toContain('hms.sid=');

    expect((await c.post('/api/auth/logout')).status).toBe(204);
    expect((await c.get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Cookie', oldCookie)).status).toBe(401);
    expect(await AuditLog.countDocuments({ action: 'logout', username: 'nina' })).toBe(1);
  });

  it('requires a signed-in user and a CSRF token', async () => {
    const c = await signedIn(app, 'nina');
    expect((await c.agent.post('/api/auth/logout')).status).toBe(403);
    expect((await c.get('/api/auth/me')).status).toBe(200);
    expect((await request(app).post('/api/auth/logout')).status).toBe(403);
  });
});
