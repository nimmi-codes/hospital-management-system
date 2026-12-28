import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROLES } from '../src/config/roles.js';
import { makeUser, resetData, signedIn, startTestApp, stopTestApp } from './helpers.js';

const PDF = Buffer.from('%PDF-1.7\n%%EOF');
const person = { fullName: 'Nimal', dateOfBirth: '1980-05-17', gender: 'male', phone: '0712345678' };

// What each role may do with patients.
const ACCESS = {
  administrator: ['view', 'manage', 'upload', 'download'],
  doctor: ['view', 'download'],
  nurse: ['view', 'download'],
  receptionist: ['view', 'manage', 'upload'],
  lab_staff: [],
  pharmacist: [],
  accountant: [],
};

let app;
let patientUrl;
let documentUrl;
beforeAll(async () => {
  app = await startTestApp('patient_access');
  await resetData();
  for (const { key } of ROLES) await makeUser(`u_${key}`, key);
  const admin = await signedIn(app, 'u_administrator');
  patientUrl = `/api/patients/${(await admin.post('/api/patients', person)).body.patient.id}`;
  const { document } = (await admin.upload(`${patientUrl}/documents`, 'a.pdf', PDF)).body;
  documentUrl = `${patientUrl}/documents/${document.id}`;
});
afterAll(stopTestApp);

describe('patient role access', () => {
  it.each(Object.entries(ACCESS))('%s may do only: %j', async (role, allowed) => {
    const c = await signedIn(app, `u_${role}`);
    const expected = (action, success) => (allowed.includes(action) ? success : 403);

    expect((await c.get('/api/patients')).status).toBe(expected('view', 200));
    expect((await c.get(patientUrl)).status).toBe(expected('view', 200));
    expect((await c.get(`${patientUrl}/documents`)).status).toBe(expected('view', 200));
    expect((await c.post('/api/patients', person)).status).toBe(expected('manage', 201));
    expect((await c.patch(patientUrl, { address: 'Galle' })).status).toBe(expected('manage', 200));
    expect((await c.upload(`${patientUrl}/documents`, 'b.pdf', PDF)).status).toBe(expected('upload', 201));
    expect((await c.get(documentUrl)).status).toBe(expected('download', 200));
  });

  it('refuses everything, downloads included, without a session', async () => {
    for (const url of ['/api/patients', patientUrl, `${patientUrl}/documents`, documentUrl]) {
      expect((await request(app).get(url)).status).toBe(401);
    }
  });

  it('refuses an upload without a CSRF token', async () => {
    const c = await signedIn(app, 'u_receptionist');
    const res = await c.agent.post(`${patientUrl}/documents`).set('X-File-Name', 'a.pdf').send(PDF);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('CSRF');
  });
});
