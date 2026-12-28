import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AuditLog } from '../src/models/AuditLog.js';
import { Patient } from '../src/models/Patient.js';
import { makeUser, resetData, signedIn, startTestApp, stopTestApp } from './helpers.js';

let app;
let desk;
beforeAll(async () => {
  app = await startTestApp('patients');
});
afterAll(stopTestApp);
beforeEach(async () => {
  await resetData();
  await makeUser('desk', 'receptionist');
  desk = await signedIn(app, 'desk');
});

const details = (extra = {}) => ({
  fullName: 'Nimal Perera',
  dateOfBirth: '1980-05-17',
  gender: 'male',
  phone: '071 234 5678',
  address: '12 Lake Road, Kandy',
  ...extra,
});

const register = async (extra) => {
  const res = await desk.post('/api/patients', details(extra));
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.patient;
};

describe('registration', () => {
  it('gives each patient the next number and audits it without personal details', async () => {
    const first = await register();
    const second = await register({ fullName: 'Sita Silva' });
    expect([first.patientNumber, second.patientNumber]).toEqual(['P000001', 'P000002']);

    const log = await AuditLog.find({ recordType: 'Patient' }).lean();
    expect(log).toHaveLength(2);
    expect(log[0]).toMatchObject({ username: 'desk', action: 'create' });
    expect(JSON.stringify(log)).not.toContain('Nimal');
  });

  it('gives different numbers to patients registered at the same time', async () => {
    const results = await Promise.all(Array.from({ length: 15 }, () => desk.post('/api/patients', details())));
    expect(results.every((r) => r.status === 201)).toBe(true);
    const numbers = results.map((r) => r.body.patient.patientNumber).sort();
    expect(numbers).toEqual(Array.from({ length: 15 }, (_, i) => `P${String(i + 1).padStart(6, '0')}`));
  });

  it('returns a clear error for each bad field', async () => {
    const res = await desk.post('/api/patients', { fullName: ' ', dateOfBirth: '2999-01-01', gender: 'x', phone: '----------' });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({
      fullName: 'Full name is required',
      dateOfBirth: 'Date of birth cannot be in the future',
      gender: 'Choose a gender',
      phone: 'Enter a valid phone number',
    });
    expect((await desk.post('/api/patients', details({ patientNumber: 'P999999' }))).status).toBe(400);
    expect(await Patient.countDocuments()).toBe(0);
  });

  it('updates details but never the patient number', async () => {
    const { id } = await register();
    const res = await desk.patch(`/api/patients/${id}`, { fullName: 'Nimal J Perera', phone: '0777654321' });
    expect(res.body.patient).toMatchObject({ patientNumber: 'P000001', fullName: 'Nimal J Perera' });
    expect((await desk.get(`/api/patients/${id}`)).body.patient.phone).toBe('0777654321');
    expect((await desk.get('/api/patients?q=0777654321')).body.total).toBe(1);
    expect((await desk.patch(`/api/patients/${id}`, { patientNumber: 'P000009' })).status).toBe(400);
    expect(await AuditLog.countDocuments({ recordType: 'Patient', action: 'update' })).toBe(1);
  });

  it('answers 404 for an unknown patient', async () => {
    expect((await desk.get('/api/patients/0123456789abcdef01234567')).status).toBe(404);
  });
});

describe('search', () => {
  beforeEach(async () => {
    await register();
    await register({ fullName: 'Sita Silva', phone: '+94 77 555 1234' });
    await register({ fullName: 'Kamal Silva', phone: '(081) 222-3344' });
  });
  const search = async (q) => {
    const { body } = await desk.get(`/api/patients?q=${encodeURIComponent(q)}`);
    return body.items.map((p) => p.fullName);
  };

  it.each([
    ['patient number', 'p000002', ['Sita Silva']],
    ['part of a name, in any case', 'SILVA', ['Kamal Silva', 'Sita Silva']],
    ['phone without spaces', '0712345678', ['Nimal Perera']],
    ['phone with other spacing', '071-234 5678', ['Nimal Perera']],
    ['local form of an international phone', '0775551234', ['Sita Silva']],
    ['nothing that matches', 'zzz', []],
    ['special characters, taken literally', '.*', []],
  ])('finds by %s', async (label, q, expected) => {
    expect(await search(q)).toEqual(expected);
  });

  it('returns one page at a time', async () => {
    const { body } = await desk.get('/api/patients?limit=2&page=2');
    expect(body).toMatchObject({ total: 3, page: 2, pages: 2 });
    expect(body.items).toHaveLength(1);
  });
});
