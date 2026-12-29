import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app, attended, desk, doctor, patient, TODAY, useAppointmentApp } from './appointmentSetup.js';
import { makeUser, signedIn } from './helpers.js';

useAppointmentApp('records_access');

const SECRET = 'SECRET-DIAGNOSIS';
const clients = {};
let record;

beforeAll(async () => {
  for (const role of ['administrator', 'nurse', 'lab_staff', 'pharmacist', 'accountant']) await makeUser(role, role);
  const names = { administrator: 0, nurse: 0, lab_staff: 0, pharmacist: 0, accountant: 0, doctor: 'doc1', otherDoctor: 'doc2' };
  await Promise.all(
    Object.entries(names).map(async ([key, name]) => {
      clients[key] = await signedIn(app, name || key);
    }),
  );
  clients.receptionist = desk;
});

beforeEach(async () => {
  const appointment = await attended();
  const body = { appointmentId: String(appointment._id), diagnosis: SECRET, treatment: SECRET, notes: SECRET };
  const res = await clients.doctor.post('/api/medical-records', body);
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  record = res.body.record;
});

const ALL = ['readRecords', 'writeRecords', 'viewAdmissions', 'admit', 'discharge', 'viewMedicines', 'manageMedicines'];
const ACCESS = {
  administrator: ALL,
  doctor: ['readRecords', 'writeRecords', 'viewAdmissions', 'admit', 'discharge', 'viewMedicines'],
  nurse: ['readRecords', 'viewAdmissions'],
  receptionist: ['viewAdmissions', 'admit'],
  lab_staff: [],
  pharmacist: ['viewMedicines', 'manageMedicines'],
  accountant: [],
};

describe('medical role access', () => {
  it.each(Object.entries(ACCESS))('%s may do only: %j', async (role, allowed) => {
    const c = clients[role];
    const ID = '0123456789abcdef01234567';
    // Allowed calls use empty or unknown input, so they fail later than the
    // permission check: anything but 403 means the role got through.
    const calls = {
      readRecords: [
        ['get', `/api/medical-records?patientId=${patient.id}`],
        ['get', `/api/medical-records/${record.id}`],
      ],
      writeRecords: [
        ['get', `/api/medical-records/visits?patientId=${patient.id}`],
        ['post', '/api/medical-records'],
        ['put', `/api/medical-records/${ID}`],
      ],
      viewAdmissions: [['get', '/api/admissions']],
      admit: [['post', '/api/admissions']],
      discharge: [['post', `/api/admissions/${ID}/discharge`]],
      viewMedicines: [['get', '/api/medicines']],
      manageMedicines: [
        ['post', '/api/medicines'],
        ['patch', `/api/medicines/${ID}`],
      ],
    };
    for (const [action, list] of Object.entries(calls)) {
      const results = await Promise.all(list.map(([method, url]) => c[method](url, {})));
      results.forEach(({ status }, i) => {
        const label = `${action}: ${list[i].join(' ')} -> ${status}`;
        if (allowed.includes(action)) expect(status, label).not.toBe(403);
        else expect(status, label).toBe(403);
      });
    }
  });

  it.each(['receptionist', 'lab_staff', 'pharmacist', 'accountant'])(
    'never sends diagnosis data to %s from any route',
    async (role) => {
      const visit = { patientId: patient.id, doctorId: doctor.id, ward: 'A', bed: '1', admittedOn: TODAY, dailyCharge: '1' };
      await clients.administrator.post('/api/admissions', visit);
      const range = `from=${TODAY}&to=${TODAY}`;
      const urls = [
        '/api/auth/me',
        '/api/patients',
        `/api/patients/${patient.id}`,
        `/api/patients/${patient.id}/documents`,
        `/api/appointments?patientId=${patient.id}`,
        `/api/appointments/calendar?${range}`,
        `/api/appointments/summary?${range}`,
        `/api/admissions?patientId=${patient.id}`,
        '/api/medicines',
        '/api/audit-logs',
        `/api/medical-records?patientId=${patient.id}`,
        `/api/medical-records/${record.id}`,
        `/api/medical-records/visits?patientId=${patient.id}`,
      ];
      const results = await Promise.all(urls.map((url) => clients[role].get(url)));
      results.forEach((res, i) => {
        expect(res.text, urls[i]).not.toContain(SECRET);
        expect(res.text, urls[i]).not.toMatch(/"diagnosis"/);
      });
    },
  );

  it('lets other doctors read a record but not edit it or write for the visit', async () => {
    const other = clients.otherDoctor;
    const { body } = await other.get(`/api/medical-records/${record.id}`);
    expect(body.record).toMatchObject({ diagnosis: SECRET, canEdit: false });
    const change = { version: 1, diagnosis: 'Changed' };
    expect((await other.put(`/api/medical-records/${record.id}`, change)).status).toBe(403);
    const visit = await attended({ startMinute: 600 });
    const own = { appointmentId: String(visit._id), diagnosis: 'X' };
    expect((await other.post('/api/medical-records', own)).status).toBe(400);
    expect((await clients.administrator.put(`/api/medical-records/${record.id}`, change)).status).toBe(200);
  });

  it('refuses everything without a session', async () => {
    for (const url of [`/api/medical-records/${record.id}`, '/api/admissions', '/api/medicines']) {
      expect((await request(app).get(url)).status).toBe(401);
    }
  });
});
