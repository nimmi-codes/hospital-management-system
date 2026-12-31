import { beforeAll, describe, expect, it } from 'vitest';
import { AuditLog } from '../src/models/AuditLog.js';
import { LabRequest } from '../src/models/LabRequest.js';
import { updateLabTest } from '../src/services/labTestService.js';
import { app, patient } from './appointmentSetup.js';
import { makeUser, signedIn } from './helpers.js';
import { act, cholesterol, complete, doc, glucose, request, useLabApp } from './labSetup.js';

useLabApp('lab_results');

let admin;
beforeAll(async () => {
  await makeUser('boss', 'administrator');
  admin = await signedIn(app, 'boss');
});

const correct = (id, body) => act(id, 'correction', { value: '6.1', reason: 'Wrong sample read', version: 1, ...body });

describe('lab test list', () => {
  const base = { name: 'Urea', sampleType: 'Blood', unit: 'mmol/L', normalLow: '2.5', normalHigh: '7.8', price: '650.50' };

  it('adds, edits and deactivates tests', async () => {
    const { labTest } = (await admin.post('/api/lab/tests', base)).body;
    expect(labTest).toMatchObject({ normalLow: 2.5, normalHigh: 7.8, priceCents: 65050, active: true });
    const edited = await admin.patch(`/api/lab/tests/${labTest.id}`, { normalLow: '', active: false });
    expect(edited.body.labTest).toMatchObject({ normalLow: null, normalHigh: 7.8, active: false });
    expect((await admin.post('/api/lab/tests', { ...base, name: 'UREA' })).status).toBe(409);
  });

  it.each([
    ['no range', { normalLow: '', normalHigh: '' }],
    ['a reversed range', { normalLow: '9', normalHigh: '1' }],
    ['a range that is not a number', { normalLow: 'low' }],
    ['a bad price', { price: '-1' }],
  ])('refuses %s', async (label, extra) => {
    expect((await admin.post('/api/lab/tests', { ...base, name: 'Bad', ...extra })).status).toBe(400);
  });
});

describe('result entry', () => {
  it.each([
    ['3.8', 'low'],
    ['3.9', 'normal'],
    ['5.6', 'normal'],
    ['5.61', 'high'],
  ])('marks glucose %s as %s', async (value, flag) => {
    const done = await complete(value, 'Fasting');
    expect(done.result).toMatchObject({ value: Number(value), flag, remarks: 'Fasting', enteredBy: 'Test lab' });
  });

  it('handles a range with one open end', async () => {
    const [{ id }] = await request(cholesterol);
    await act(id, 'collect');
    expect((await act(id, 'result', { value: '0' })).body.labRequest.result.flag).toBe('normal');
  });

  it('refuses an empty or non-numeric value', async () => {
    const [{ id }] = await request();
    await act(id, 'collect');
    for (const value of ['', ' ', 'high', '5,6', undefined]) {
      const res = await act(id, 'result', { value });
      expect(res.status).toBe(400);
      expect(res.body.fields.value).toBeDefined();
    }
    expect((await LabRequest.findById(id)).status).toBe('sample_collected');
  });

  it('uses the range from the time of the request', async () => {
    const [{ id }] = await request();
    await updateLabTest(null, glucose.id, { normalHigh: 10 });
    await act(id, 'collect');
    const res = await act(id, 'result', { value: '7' });
    await updateLabTest(null, glucose.id, { normalHigh: 5.6 });
    expect(res.body.labRequest).toMatchObject({ normalHigh: 5.6, result: { flag: 'high' } });
  });
});

describe('correcting a result', () => {
  it('needs a reason', async () => {
    const { id } = await complete();
    const res = await correct(id, { reason: ' ' });
    expect(res.status).toBe(400);
    expect(res.body.fields.reason).toBe('Reason is required');
  });

  it('keeps every old result with its reason', async () => {
    const { id } = await complete('5.0', 'First');
    await correct(id);
    const res = await correct(id, { value: '3.0', reason: 'Machine fault', version: 2 });
    expect(res.body.labRequest).toMatchObject({
      status: 'completed',
      result: { value: 3, flag: 'low', correctionReason: 'Machine fault' },
      earlierResults: [
        { value: 5, flag: 'normal', remarks: 'First', correctionReason: '' },
        { value: 6.1, flag: 'high', correctionReason: 'Wrong sample read' },
      ],
    });
  });

  it('accepts only one of two corrections of the same result', async () => {
    const { id } = await complete();
    const both = await Promise.all([correct(id), correct(id, { value: '7' })]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await LabRequest.findById(id)).earlierResults).toHaveLength(1);
  });
});

describe('report, history and audit', () => {
  it('reports the completed tests of an order and names the pending ones', async () => {
    const [a, b] = await request(glucose, cholesterol);
    expect((await doc.get(`/api/lab/reports/${a.orderId}`)).status).toBe(404);
    const done = a.name === 'Glucose' ? a : b;
    await act(done.id, 'collect');
    await act(done.id, 'result', { value: '9' });
    const { report } = (await doc.get(`/api/lab/reports/${a.orderId}`)).body;
    expect(report).toMatchObject({
      patient: { fullName: 'Nimal' },
      requestedBy: 'Test doc1',
      tests: [{ name: 'Glucose', result: { value: 9, flag: 'high' } }],
      pendingTests: ['Cholesterol'],
    });
  });

  it('lists only completed results of the patient', async () => {
    await complete();
    await request(cholesterol);
    const { body } = await doc.get(`/api/lab/results?patientId=${patient.id}`);
    expect(body.items.map((r) => r.name)).toEqual(['Glucose']);
  });

  it('audits every step without values or remarks', async () => {
    const { id } = await complete('5.4321', 'Private remark');
    await correct(id);
    const log = await AuditLog.find({ recordType: 'LabRequest' }).sort({ _id: 1 }).lean();
    expect(log.map((e) => e.action)).toEqual(['create', 'update', 'update', 'update']);
    expect(JSON.stringify(log)).not.toMatch(/5\.4321|Private|Wrong sample/);
  });
});
