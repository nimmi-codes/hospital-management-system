import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  app,
  book,
  desk,
  doctor,
  NEXT_MONDAY,
  otherDoctor,
  otherPatient,
  patient,
  useAppointmentApp,
} from './appointmentSetup.js';
import { makeUser, signedIn } from './helpers.js';

useAppointmentApp('appt_access');

const RANGE = 'from=2027-03-08&to=2027-03-14';
const views = () => [
  `/api/appointments/calendar?${RANGE}`,
  `/api/appointments/summary?${RANGE}`,
  `/api/appointments?patientId=${patient.id}`,
];

describe('appointment role access', () => {
  beforeAll(async () => {
    for (const role of ['administrator', 'nurse', 'lab_staff', 'pharmacist', 'accountant']) await makeUser(`u_${role}`, role);
    await makeUser('unlinked', 'doctor');
  });

  // view, manage (book, reschedule, see slots), change status
  it.each([
    ['u_administrator', true, true, true],
    ['desk', true, true, true],
    ['u_nurse', true, false, false],
    ['doc1', true, false, true],
    ['u_lab_staff', false, false, false],
    ['u_pharmacist', false, false, false],
    ['u_accountant', false, false, false],
  ])('%s: view %s, manage %s, status %s', async (username, view, manage, status) => {
    const { id } = await book();
    const c = await signedIn(app, username);
    for (const url of views()) expect((await c.get(url)).status, url).toBe(view ? 200 : 403);

    const slots = `/api/appointments/slots?doctorId=${doctor.id}&date=${NEXT_MONDAY}`;
    expect((await c.get(slots)).status).toBe(manage ? 200 : 403);
    const body = { patientId: patient.id, doctorId: doctor.id, date: NEXT_MONDAY, start: '11:00' };
    expect((await c.post('/api/appointments', body)).status).toBe(manage ? 201 : 403);
    const move = { date: NEXT_MONDAY, start: '11:30' };
    expect((await c.patch(`/api/appointments/${id}/reschedule`, move)).status).toBe(manage ? 200 : 403);
    const cancel = { status: 'cancelled', reason: 'Test' };
    expect((await c.patch(`/api/appointments/${id}/status`, cancel)).status).toBe(status ? 200 : 403);
  });

  it('shows and changes only a doctor’s own appointments', async () => {
    const mine = await book();
    const theirs = await book({ doctorId: otherDoctor.id, patientId: patient.id, start: '10:00' });
    const c = await signedIn(app, 'doc1');
    const ids = async (url) => (await c.get(url)).body.items.map((a) => a.id);

    expect(await ids(`/api/appointments/calendar?${RANGE}`)).toEqual([mine.id]);
    // Asking for the other doctor does not get around it.
    expect(await ids(`/api/appointments/calendar?${RANGE}&doctorId=${otherDoctor.id}`)).toEqual([mine.id]);
    expect(await ids(`/api/appointments?patientId=${patient.id}`)).toEqual([mine.id]);
    expect((await c.get(`/api/appointments/summary?${RANGE}`)).body.items).toEqual([{ date: NEXT_MONDAY, count: 1 }]);

    const cancel = { status: 'cancelled', reason: 'Test' };
    expect((await c.patch(`/api/appointments/${theirs.id}/status`, cancel)).status).toBe(404);
  });

  it('tells a doctor whose account is not linked, instead of showing anything', async () => {
    await book();
    const res = await (await signedIn(app, 'unlinked')).get(`/api/appointments/calendar?${RANGE}`);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NO_DOCTOR_RECORD');
  });

  it('filters by doctor, counts without cancelled ones and lists a patient’s history', async () => {
    const first = await book();
    await book({ doctorId: otherDoctor.id, start: '10:00' });
    await book({ patientId: otherPatient.id, start: '09:15' });
    await desk.patch(`/api/appointments/${first.id}/status`, { status: 'cancelled', reason: 'Test' });

    const get = async (url) => (await desk.get(url)).body;
    expect((await get(`/api/appointments/calendar?${RANGE}`)).items).toHaveLength(3);
    expect((await get(`/api/appointments/calendar?${RANGE}&doctorId=${otherDoctor.id}`)).items).toHaveLength(1);
    expect((await get(`/api/appointments/summary?${RANGE}`)).items).toEqual([{ date: NEXT_MONDAY, count: 2 }]);
    expect((await get(`/api/appointments?patientId=${patient.id}`)).total).toBe(2);
    expect((await desk.get('/api/appointments/calendar?from=2027-03-01&to=2027-03-31')).status).toBe(400);
  });

  it('refuses everything without a session', async () => {
    for (const url of views()) expect((await request(app).get(url)).status).toBe(401);
  });
});
