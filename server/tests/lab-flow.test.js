import { describe, expect, it } from 'vitest';
import { LabRequest } from '../src/models/LabRequest.js';
import { updateLabTest } from '../src/services/labTestService.js';
import { patient } from './appointmentSetup.js';
import { act, cholesterol, doc, glucose, lab, request, useLabApp } from './labSetup.js';

useLabApp('lab_flow');

const result = { value: '5.0' };
const statusOf = async (id) => (await LabRequest.findById(id)).status;

describe('requesting tests', () => {
  it('creates one request per test, sharing one order', async () => {
    const items = await request(glucose, cholesterol);
    expect(items.map((r) => [r.name, r.status]).sort()).toEqual([
      ['Cholesterol', 'requested'],
      ['Glucose', 'requested'],
    ]);
    expect(items[0].orderId).toBe(items[1].orderId);
  });

  it('refuses no tests, the same test twice, unknown and deactivated tests', async () => {
    const send = (testIds) => doc.post('/api/lab/requests', { patientId: patient.id, testIds });
    expect((await send([])).body.error).toBe('Choose at least one test');
    expect((await send([glucose.id, glucose.id])).status).toBe(400);
    expect((await send([glucose.id, '0123456789abcdef01234567'])).status).toBe(400);
    await updateLabTest(null, glucose.id, { active: false });
    const inactive = await send([glucose.id]);
    await updateLabTest(null, glucose.id, { active: true });
    expect(inactive.status).toBe(400);
    expect(await LabRequest.countDocuments()).toBe(0);
  });
});

describe('status flow', () => {
  it('goes from requested to sample collected to completed', async () => {
    const [{ id }] = await request();
    const collected = (await act(id, 'collect')).body.labRequest;
    expect(collected).toMatchObject({ status: 'sample_collected', collectedBy: 'Test lab' });
    expect(new Date(collected.collectedAt).getTime()).toBe(Date.now());
    expect((await act(id, 'result', result)).body.labRequest.status).toBe('completed');
  });

  it('does not allow a skipped step', async () => {
    const [{ id }] = await request();
    expect((await act(id, 'result', result)).status).toBe(409);
    expect((await act(id, 'correction', { ...result, reason: 'x', version: 1 })).status).toBe(409);
    expect(await statusOf(id)).toBe('requested');
  });

  it('does not allow a step to be repeated or undone', async () => {
    const [{ id }] = await request();
    await act(id, 'collect');
    expect((await act(id, 'collect')).status).toBe(409);
    await act(id, 'result', result);
    expect((await act(id, 'collect')).status).toBe(409);
    expect((await act(id, 'result', { value: '9' })).status).toBe(409);
    expect((await LabRequest.findById(id)).result.value).toBe(5);
  });

  it('can be cancelled before completion, and then stays cancelled', async () => {
    const [first, second] = await request(glucose, cholesterol);
    expect((await act(first.id, 'cancel', {}, doc)).body.labRequest.status).toBe('cancelled');
    await act(second.id, 'collect');
    expect((await act(second.id, 'cancel')).body.labRequest.status).toBe('cancelled');
    expect((await act(first.id, 'collect')).status).toBe(409);
    expect((await act(second.id, 'result', result)).status).toBe(409);
  });

  it('cannot be cancelled after completion', async () => {
    const [{ id }] = await request();
    await act(id, 'collect');
    await act(id, 'result', result);
    expect((await act(id, 'cancel')).status).toBe(409);
    expect(await statusOf(id)).toBe('completed');
  });

  it('applies only one of two changes made at the same moment', async () => {
    const [{ id }] = await request();
    await act(id, 'collect');
    const both = await Promise.all([act(id, 'result', result), act(id, 'cancel')]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
  });
});

describe('request list', () => {
  it('filters by status and searches by patient and test', async () => {
    const [{ id }] = await request(glucose, cholesterol);
    await act(id, 'collect');
    const total = async (query) => (await lab.get(`/api/lab/requests?${query}`)).body.total;
    expect(await total('status=requested')).toBe(1);
    expect(await total('status=sample_collected')).toBe(1);
    expect(await total('q=nimal')).toBe(2);
    expect(await total('q=gluc')).toBe(1);
  });
});
