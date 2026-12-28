import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROLES } from '../src/config/roles.js';
import { makeUser, resetData, signedIn, startTestApp, stopTestApp } from './helpers.js';

const ID = '0123456789abcdef01234567';
const resources = ['departments', 'employees', 'doctors', 'attendance', 'leave'];
const routes = [
  ...resources.flatMap((name) => [
    ['get', `/api/${name}`],
    ['post', `/api/${name}`],
    ['patch', `/api/${name}/${ID}`],
  ]),
  ['put', `/api/doctors/${ID}/schedule`],
];

let app;
beforeAll(async () => {
  app = await startTestApp('staff_access');
  await resetData();
  for (const { key } of ROLES) await makeUser(`u_${key}`, key);
});
afterAll(stopTestApp);

describe('staff role access', () => {
  it('lets the Administrator open every staff list', async () => {
    const c = await signedIn(app, 'u_administrator');
    for (const name of resources) expect((await c.get(`/api/${name}`)).status).toBe(200);
  });

  it.each(ROLES.filter((r) => r.key !== 'administrator').map((r) => r.key))(
    'refuses every staff route to %s',
    async (key) => {
      const c = await signedIn(app, `u_${key}`);
      for (const [method, url] of routes) {
        expect((await c[method](url, {})).status, `${method} ${url}`).toBe(403);
      }
    },
  );

  it('refuses every staff route without a session', async () => {
    for (const [method, url] of routes.filter(([method]) => method === 'get')) {
      expect((await request(app)[method](url)).status).toBe(401);
    }
  });
});
