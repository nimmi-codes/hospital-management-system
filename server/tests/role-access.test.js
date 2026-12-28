import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROLES } from '../src/config/roles.js';
import { Role } from '../src/models/Role.js';
import { makeUser, resetData, signedIn, startTestApp, stopTestApp } from './helpers.js';

const ID = '0123456789abcdef01234567';
const adminRoutes = [
  ['get', '/api/roles'],
  ['get', '/api/users'],
  ['post', '/api/users'],
  ['patch', `/api/users/${ID}`],
  ['post', `/api/users/${ID}/reset-password`],
  ['get', '/api/audit-logs'],
];

let app;
beforeAll(async () => {
  app = await startTestApp('roles');
  await resetData();
  for (const { key } of ROLES) await makeUser(`u_${key}`, key);
});
afterAll(stopTestApp);

describe('role access', () => {
  it('has the seven roles', async () => {
    expect(await Role.countDocuments()).toBe(7);
  });

  it('lets the Administrator open user management and the audit log', async () => {
    const c = await signedIn(app, 'u_administrator');
    for (const url of ['/api/roles', '/api/users', '/api/audit-logs']) {
      expect((await c.get(url)).status).toBe(200);
    }
  });

  it.each(ROLES.filter((r) => r.key !== 'administrator').map((r) => r.key))(
    'refuses every administrator route to %s',
    async (key) => {
      const c = await signedIn(app, `u_${key}`);
      const { permissions } = (await c.get('/api/auth/me')).body.user;
      expect(permissions).not.toContain('users:manage');
      expect(permissions).not.toContain('audit:view');
      for (const [method, url] of adminRoutes) {
        const res = await c[method](url, {});
        expect(res.status, `${method} ${url}`).toBe(403);
        expect(res.body.code).toBe('FORBIDDEN');
      }
    },
  );

  it('refuses requests with no session', async () => {
    const res = await request(app).get('/api/users');
    expect(res.status).toBe(401);
  });
});
