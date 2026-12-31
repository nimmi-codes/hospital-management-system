import { beforeAll, expect } from 'vitest';
import { createLabTest } from '../src/services/labTestService.js';
import { app, patient, useAppointmentApp } from './appointmentSetup.js';
import { makeUser, signedIn } from './helpers.js';

export let doc; // signed-in doctor
export let lab; // signed-in laboratory staff
export let glucose; // normal 3.9 to 5.6
export let cholesterol; // normal up to 5.2, no lower end

export function useLabApp(name) {
  useAppointmentApp(name);
  beforeAll(async () => {
    await makeUser('lab', 'lab_staff');
    [doc, lab] = await Promise.all([signedIn(app, 'doc1'), signedIn(app, 'lab')]);
    const base = { sampleType: 'Blood', unit: 'mmol/L', price: 50000 };
    glucose = await createLabTest(null, { ...base, name: 'Glucose', normalLow: 3.9, normalHigh: 5.6 });
    cholesterol = await createLabTest(null, { ...base, name: 'Cholesterol', normalLow: null, normalHigh: 5.2 });
  });
}

export async function request(...tests) {
  const testIds = (tests.length ? tests : [glucose]).map((t) => t.id);
  const res = await doc.post('/api/lab/requests', { patientId: patient.id, testIds });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.items;
}

export const act = (id, action, body = {}, client = lab) => client.post(`/api/lab/requests/${id}/${action}`, body);

// A completed glucose test.
export async function complete(value = '5.0', remarks = '') {
  const [{ id }] = await request();
  await act(id, 'collect');
  const res = await act(id, 'result', { value, remarks });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.labRequest;
}
