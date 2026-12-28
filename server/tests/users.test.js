import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AuditLog } from '../src/models/AuditLog.js';
import { User } from '../src/models/User.js';
import { seedAdmin } from '../src/services/seedService.js';
import { client, makeUser, PASSWORD, resetData, signedIn, startTestApp, stopTestApp } from './helpers.js';

let app;
let admin;
beforeAll(async () => {
  app = await startTestApp('users');
});
afterAll(stopTestApp);
beforeEach(async () => {
  await resetData();
  await makeUser('boss', 'administrator');
  admin = await signedIn(app, 'boss');
});

const newUser = { username: 'dr.silva', fullName: 'Dr Silva', role: 'doctor', password: PASSWORD };

describe('user management and passwords', () => {
  it('creates, edits and deactivates a user, and audits each change', async () => {
    const created = await admin.post('/api/users', newUser);
    expect(created.status).toBe(201);
    expect(created.body.user.mustChangePassword).toBe(true);
    const { id } = created.body.user;

    const edited = await admin.patch(`/api/users/${id}`, { fullName: 'Dr N Silva', role: 'nurse' });
    expect(edited.body.user).toMatchObject({ fullName: 'Dr N Silva', role: { key: 'nurse' } });
    expect((await admin.patch(`/api/users/${id}`, { active: false })).body.user.active).toBe(false);

    const actions = await AuditLog.find({ recordId: id }).sort({ _id: 1 }).lean();
    expect(actions.map((a) => [a.username, a.action])).toEqual([
      ['boss', 'create'],
      ['boss', 'update'],
      ['boss', 'update'],
    ]);
  });

  it('returns clear validation errors', async () => {
    const res = await admin.post('/api/users', { username: 'x', fullName: '', role: 'king', password: 'short' });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.fields).sort()).toEqual(['fullName', 'password', 'role', 'username']);

    await admin.post('/api/users', newUser);
    expect((await admin.post('/api/users', newUser)).status).toBe(409);
    expect((await admin.patch('/api/users/nope', { active: false })).status).toBe(400);
  });

  it('paginates and searches on the server', async () => {
    for (const name of ['amal', 'bimal', 'kamal']) await makeUser(name);
    const page = await admin.get('/api/users?q=mal&limit=2&page=2');
    expect(page.body).toMatchObject({ total: 3, page: 2, pages: 2 });
    expect(page.body.items.map((u) => u.username)).toEqual(['kamal']);
    // Special characters are searched literally.
    expect((await admin.get('/api/users?q=.*')).body.total).toBe(0);
  });

  it('stops an administrator deactivating or demoting themselves', async () => {
    const { _id } = await User.findOne({ username: 'boss' });
    expect((await admin.patch(`/api/users/${_id}`, { active: false })).status).toBe(400);
    expect((await admin.patch(`/api/users/${_id}`, { role: 'nurse' })).status).toBe(400);
  });

  it('ends the sessions of a deactivated user', async () => {
    const nurse = await makeUser('nina');
    const session = await signedIn(app, 'nina');
    await admin.patch(`/api/users/${nurse.id}`, { active: false });
    expect((await session.get('/api/auth/me')).status).toBe(401);
  });

  it('reset: ends sessions and forces a password change at next login', async () => {
    const nurse = await makeUser('nina', 'administrator');
    const old = await signedIn(app, 'nina');
    expect((await admin.post(`/api/users/${nurse.id}/reset-password`, { password: 'Temp12345' })).status).toBe(200);
    expect((await old.get('/api/auth/me')).status).toBe(401);
    expect((await (await client(app)).login('nina', PASSWORD)).status).toBe(401);

    const fresh = await signedIn(app, 'nina', 'Temp12345');
    const blocked = await fresh.get('/api/users');
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe('PASSWORD_CHANGE_REQUIRED');
  });

  it('lets a user change their own password and signs out their other sessions', async () => {
    await makeUser('nina', 'nurse', { mustChangePassword: true });
    const first = await signedIn(app, 'nina');
    const other = await signedIn(app, 'nina');

    const wrong = await first.post('/api/auth/password', { currentPassword: 'Nope12345', newPassword: 'Fresh12345' });
    expect(wrong.status).toBe(400);
    const same = await first.post('/api/auth/password', { currentPassword: PASSWORD, newPassword: PASSWORD });
    expect(same.status).toBe(400);

    const ok = await first.post('/api/auth/password', { currentPassword: PASSWORD, newPassword: 'Fresh12345' });
    expect(ok.status).toBe(200);
    expect(ok.body.user.mustChangePassword).toBe(false);
    expect((await first.get('/api/auth/me')).status).toBe(200);
    expect((await other.get('/api/auth/me')).status).toBe(401);
    expect((await (await client(app)).login('nina', 'Fresh12345')).status).toBe(200);
  });

  it('seeds only the first administrator', async () => {
    expect(await seedAdmin('second', PASSWORD)).toBe(false);
    await resetData();
    await expect(seedAdmin('admin', 'weak')).rejects.toThrow('at least 8');
    expect(await seedAdmin('admin', PASSWORD)).toBe(true);
    expect((await (await client(app)).login('admin')).status).toBe(200);
  });
});
