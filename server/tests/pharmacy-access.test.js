import supertest from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { Prescription } from '../src/models/Prescription.js';
import { app, attended, desk } from './appointmentSetup.js';
import { makeUser, signedIn } from './helpers.js';
import { paracetamol, pharmacist, stock, usePharmacyApp } from './pharmacySetup.js';

usePharmacyApp('pharmacy_access');

const ID = '0123456789abcdef01234567';
const clients = {};
beforeAll(async () => {
  const roles = ['administrator', 'nurse', 'lab_staff', 'accountant'];
  for (const role of roles) await makeUser(role, role);
  await Promise.all(
    [...roles, 'doc1'].map(async (name) => {
      clients[name] = await signedIn(app, name);
    }),
  );
  Object.assign(clients, { doctor: clients.doc1, pharmacist, receptionist: desk });
});

const ROUTES = [
  ['get', '/api/stock/batches'],
  ['post', '/api/stock/batches'],
  ['post', `/api/stock/batches/${ID}/adjust`],
  ['get', '/api/stock/low'],
  ['get', '/api/stock/movements'],
  ['get', '/api/prescriptions'],
  ['get', `/api/prescriptions/${ID}`],
  ['post', `/api/prescriptions/${ID}/dispense`],
];

describe('pharmacy role access', () => {
  it.each([
    ['administrator', true],
    ['pharmacist', true],
    ['doctor', false],
    ['nurse', false],
    ['receptionist', false],
    ['lab_staff', false],
    ['accountant', false],
  ])('%s may use stock and prescriptions: %s', async (role, allowed) => {
    // Unknown IDs and empty input fail after the permission check, so anything
    // but 403 means the role got through.
    const results = await Promise.all(ROUTES.map(([method, url]) => clients[role][method](url, {})));
    results.forEach(({ status }, i) => {
      const label = `${ROUTES[i].join(' ')} -> ${status}`;
      if (allowed) expect(status, label).not.toBe(403);
      else expect(status, label).toBe(403);
    });
  });

  it('shows pharmacists the prescription but nothing of the medical record', async () => {
    await stock('P1', 50, '2028-01-01');
    const item = { medicineId: paracetamol.id, dose: '1', frequency: 'Daily', duration: '5 days', quantity: 5 };
    const { record } = (
      await clients.doctor.post('/api/medical-records', {
        appointmentId: String((await attended())._id),
        diagnosis: 'SECRET-DIAGNOSIS',
        treatment: 'SECRET-TREATMENT',
        notes: 'SECRET-NOTES',
        prescription: [item],
      })
    ).body;
    const { _id } = await Prescription.findOne();

    const list = await pharmacist.get('/api/prescriptions?q=nimal');
    const one = await pharmacist.get(`/api/prescriptions/${_id}`);
    const dispensed = await pharmacist.post(`/api/prescriptions/${_id}/dispense`, { revision: one.body.prescription.revision });
    const history = await pharmacist.get('/api/stock/movements');
    expect(list.body.items).toHaveLength(1);
    expect(one.body.prescription.items[0]).toMatchObject({ name: 'Paracetamol', quantity: 5, inStock: 50 });
    expect(dispensed.status).toBe(200);
    for (const res of [list, one, dispensed, history]) {
      expect(res.text).not.toMatch(/SECRET|diagnosis|treatment|notes/i);
      expect(res.text).not.toContain(record.id);
    }
    expect((await pharmacist.get(`/api/medical-records/${record.id}`)).status).toBe(403);
  });

  it('shows doctors medicines without stock figures', async () => {
    const res = await clients.doctor.get('/api/medicines');
    expect(res.body.items).toHaveLength(2);
    expect(res.text).not.toContain('"stock"');
  });

  it('refuses everything without a session', async () => {
    const results = await Promise.all(
      ROUTES.filter(([method]) => method === 'get').map(([, url]) => supertest(app).get(url)),
    );
    expect(results.every((r) => r.status === 401)).toBe(true);
  });
});
