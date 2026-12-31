import supertest from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { app, desk, patient } from './appointmentSetup.js';
import { makeUser, signedIn } from './helpers.js';
import { act, complete, doc, glucose, lab, request, useLabApp } from './labSetup.js';

useLabApp('lab_access');

const clients = {};
beforeAll(async () => {
  const roles = ['administrator', 'nurse', 'pharmacist', 'accountant'];
  for (const role of roles) await makeUser(role, role);
  await Promise.all(
    [...roles, 'doc2'].map(async (name) => {
      clients[name] = await signedIn(app, name);
    }),
  );
  Object.assign(clients, { doctor: doc, lab_staff: lab, receptionist: desk });
});

const ALL = ['viewTests', 'manageTests', 'viewRequests', 'request', 'collect', 'enter', 'cancel', 'results'];
const ACCESS = {
  administrator: ALL,
  doctor: ['viewTests', 'viewRequests', 'request', 'cancel', 'results'],
  nurse: ['viewRequests', 'collect'],
  lab_staff: ['viewRequests', 'collect', 'enter', 'cancel', 'results'],
  receptionist: [],
  pharmacist: [],
  accountant: [],
};

describe('lab role access', () => {
  it.each(Object.entries(ACCESS))('%s may do only: %j', async (role, allowed) => {
    const c = clients[role];
    const ID = '0123456789abcdef01234567';
    // Unknown IDs and empty input fail after the permission check, so anything
    // but 403 means the role got through.
    const calls = {
      viewTests: [['get', '/api/lab/tests']],
      manageTests: [['post', '/api/lab/tests'], ['patch', `/api/lab/tests/${ID}`]],
      viewRequests: [['get', '/api/lab/requests']],
      request: [['post', '/api/lab/requests']],
      collect: [['post', `/api/lab/requests/${ID}/collect`]],
      enter: [['post', `/api/lab/requests/${ID}/result`], ['post', `/api/lab/requests/${ID}/correction`]],
      cancel: [['post', `/api/lab/requests/${ID}/cancel`]],
      results: [['get', `/api/lab/results?patientId=${patient.id}`], ['get', `/api/lab/reports/${ID}`]],
    };
    const list = Object.entries(calls).flatMap(([action, urls]) => urls.map((call) => [action, ...call]));
    const results = await Promise.all(list.map(([, method, url]) => c[method](url, {})));
    results.forEach(({ status }, i) => {
      const [action, method, url] = list[i];
      const label = `${action}: ${method} ${url} -> ${status}`;
      if (allowed.includes(action)) expect(status, label).not.toBe(403);
      else expect(status, label).toBe(403);
    });
  });

  it('lets a nurse see a completed request, but not its result', async () => {
    const { orderId } = await complete('77.7', 'SECRET-REMARK');
    const res = await clients.nurse.get('/api/lab/requests');
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].status).toBe('completed');
    expect(res.text).not.toMatch(/77\.7|SECRET|"result"|"earlierResults"/);
    expect((await clients.nurse.get(`/api/lab/reports/${orderId}`)).status).toBe(403);
  });

  it('records a nurse who collects the sample', async () => {
    const [{ id }] = await request();
    expect((await act(id, 'collect', {}, clients.nurse)).body.labRequest.collectedBy).toBe('Test nurse');
  });

  it('lets a doctor cancel only their own request', async () => {
    const [{ id }] = await request(glucose);
    expect((await act(id, 'cancel', {}, clients.doc2)).status).toBe(403);
    expect((await act(id, 'cancel', {}, doc)).status).toBe(200);
  });

  it('refuses everything without a session', async () => {
    for (const url of ['/api/lab/tests', '/api/lab/requests', `/api/lab/results?patientId=${patient.id}`]) {
      expect((await supertest(app).get(url)).status).toBe(401);
    }
  });
});
