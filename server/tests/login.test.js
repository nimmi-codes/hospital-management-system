import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { config } from '../src/config/env.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { LoginAttempt } from '../src/models/LoginAttempt.js';
import { User } from '../src/models/User.js';
import { client, makeUser, PASSWORD, resetData, signedIn, startTestApp, stopTestApp } from './helpers.js';

let app;
beforeAll(async () => {
  app = await startTestApp('login');
});
afterAll(stopTestApp);
beforeEach(async () => {
  await resetData();
  await makeUser('nina');
});

describe('login', () => {
  it('signs in with a correct username and password', async () => {
    const c = await client(app);
    const res = await c.login('NINA');

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ username: 'nina', role: { key: 'nurse' } });
    expect(res.body.user.passwordHash).toBeUndefined();
    const cookie = res.headers['set-cookie'].join(';');
    expect(cookie).toContain('hms.sid=');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect((await c.get('/api/auth/me')).status).toBe(200);
    expect(await mongoose.connection.collection('sessions').countDocuments({ 'session.userId': { $exists: true } })).toBe(1);
  });

  it('marks the cookie secure in production', async () => {
    config.trustProxy = 1;
    const prod = await startTestApp('login', { isProduction: true });
    config.trustProxy = 0;

    const https = await request(prod).get('/api/auth/csrf').set('X-Forwarded-Proto', 'https');
    expect(https.headers['set-cookie'].join(';')).toContain('Secure');
    // Over plain HTTP a secure cookie is not sent at all.
    const http = await request(prod).get('/api/auth/csrf');
    expect(http.headers['set-cookie']).toBeUndefined();
  });

  it('stores only a bcrypt hash of the password', async () => {
    const user = await User.findOne({ username: 'nina' }).select('+passwordHash');
    expect(user.passwordHash).toMatch(/^\$2[aby]\$12\$/);
    expect(user.passwordHash).not.toContain(PASSWORD);
  });

  it('gives the same message for a wrong password, unknown user and deactivated user', async () => {
    await makeUser('gone');
    await User.updateOne({ username: 'gone' }, { active: false });
    const c = await client(app);

    for (const [name, password] of [['nina', 'wrong-pass1'], ['nobody', PASSWORD], ['gone', PASSWORD]]) {
      const res = await c.login(name, password);
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Invalid username or password');
    }
  });

  it('rejects missing or non-text input', async () => {
    const c = await client(app);
    expect((await c.post('/api/auth/login', {})).status).toBe(400);
    const res = await c.post('/api/auth/login', { username: { $ne: null }, password: { $ne: null } });
    expect(res.status).toBe(400);
    expect(res.body.fields.username).toBeDefined();
  });

  it('rejects a login without a valid CSRF token', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'nina', password: PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CSRF');
  });

  it('changes the session ID at login', async () => {
    const c = await client(app);
    const before = (await c.get('/api/auth/csrf')).body.csrfToken;
    const res = await c.login('nina');
    expect(res.body.csrfToken).not.toBe(before);
  });

  it('locks a username after 5 failures, even for the right password, then unlocks', async () => {
    const c = await client(app);
    for (let i = 0; i < 5; i++) expect((await c.login('nina', 'wrong-pass1')).status).toBe(401);

    const locked = await c.login('nina');
    expect(locked.status).toBe(429);
    expect(locked.body.code).toBe('LOCKED');

    await LoginAttempt.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    expect((await c.login('nina')).status).toBe(200);
  });

  it('holds the limit when guesses arrive in parallel', async () => {
    const c = await client(app);
    const results = await Promise.all(Array.from({ length: 12 }, () => c.login('nina', 'wrong-pass1')));
    expect(results.filter((r) => r.status === 401)).toHaveLength(5);
    expect(results.filter((r) => r.status === 429)).toHaveLength(7);
  });

  it('limits failures from one address across many usernames', async () => {
    const limited = await startTestApp('login', { loginRateLimit: 3 });
    const c = await client(limited);
    for (const name of ['a1', 'a2', 'a3']) expect((await c.login(name)).status).toBe(401);
    expect((await c.login('nina')).status).toBe(429);
  });

  it('writes a login audit entry without the password', async () => {
    await signedIn(app, 'nina');
    const entry = await AuditLog.findOne({ action: 'login' }).lean();
    expect(entry).toMatchObject({ username: 'nina', recordType: 'User' });
    expect(entry.createdAt).toBeInstanceOf(Date);
    expect(JSON.stringify(await AuditLog.find().lean())).not.toContain(PASSWORD);
  });
});
