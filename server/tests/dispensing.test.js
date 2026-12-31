import { describe, expect, it } from 'vitest';
import { AuditLog } from '../src/models/AuditLog.js';
import { Prescription } from '../src/models/Prescription.js';
import { StockMovement } from '../src/models/StockMovement.js';
import { attended, app, TODAY } from './appointmentSetup.js';
import { signedIn } from './helpers.js';
import {
  amoxicillin,
  dispense,
  expectHistory,
  paracetamol,
  pharmacist,
  prescribe,
  quantities,
  secondPharmacist,
  stock,
  usePharmacyApp,
} from './pharmacySetup.js';

usePharmacyApp('dispensing');

const LATER = '2028-01-01';
const load = (p) => Prescription.findById(p._id).lean();

describe('dispensing', () => {
  it('dispenses every medicine and records it in the stock history', async () => {
    await stock('P1', 50, LATER);
    await stock('A1', 30, LATER, amoxicillin);
    const p = await prescribe([paracetamol, 20], [amoxicillin, 15]);
    const res = await dispense(p);
    expect(res.status).toBe(200);
    expect(res.body.prescription).toMatchObject({
      status: 'dispensed',
      items: [{ dispensedQuantity: 20 }, { dispensedQuantity: 15 }],
    });
    expect(await quantities()).toEqual({ P1: 30, A1: 15 });
    await expectHistory([['P1', 'dispensed', -20, 30], ['A1', 'dispensed', -15, 15]]);
    expect(await AuditLog.countDocuments({ recordType: 'Prescription', action: 'update' })).toBe(1);
  });

  it('uses the batch that expires first, then the next', async () => {
    await stock('LATE', 100, LATER);
    await stock('SOON', 5, '2027-04-01');
    await stock('MIDDLE', 10, '2027-06-01');
    await dispense(await prescribe([paracetamol, 12]));
    expect(await quantities()).toEqual({ LATE: 100, SOON: 0, MIDDLE: 3 });
  });

  it('never uses an expired batch, but does use one on its last day', async () => {
    await stock('EXPIRED', 100, '2027-02-28');
    const p = await prescribe([paracetamol, 5]);
    expect((await dispense(p, { allowPartial: true })).status).toBe(409);
    await stock('LASTDAY', 5, TODAY);
    expect((await dispense(p)).body.prescription.status).toBe('dispensed');
    expect(await quantities()).toEqual({ EXPIRED: 100, LASTDAY: 0 });
  });

  it('refuses a second time', async () => {
    await stock('P1', 50, LATER);
    const p = await prescribe([paracetamol, 10]);
    await dispense(p);
    const again = await dispense({ _id: p._id, revision: 1 });
    expect(again.status).toBe(409);
    expect(again.body.error).toBe('This prescription is already dispensed');
    expect(await quantities()).toEqual({ P1: 40 });
  });
});

describe('short stock', () => {
  it('asks first, and takes nothing until partial dispensing is allowed', async () => {
    await stock('P1', 6, LATER);
    await stock('A1', 30, LATER, amoxicillin);
    const p = await prescribe([amoxicillin, 15], [paracetamol, 10]);
    const res = await dispense(p);
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ code: 'SHORT_STOCK', error: 'Stock is short: Paracetamol 500 mg (6 of 10)' });
    expect(await quantities()).toEqual({ P1: 6, A1: 30 });
    expect(await StockMovement.countDocuments()).toBe(0);
  });

  it('dispenses what there is, keeps the rest pending and finishes it later', async () => {
    await stock('P1', 6, LATER);
    const p = await prescribe([paracetamol, 10], [amoxicillin, 5]);
    const partial = (await dispense(p, { allowPartial: true })).body.prescription;
    expect(partial).toMatchObject({
      status: 'pending',
      partlyDispensed: true,
      items: [{ quantity: 10, dispensedQuantity: 6 }, { dispensedQuantity: 0 }],
    });
    expect((await dispense({ _id: p._id, revision: 1 }, { allowPartial: true })).status).toBe(409);

    await stock('P2', 50, LATER);
    await stock('A1', 50, LATER, amoxicillin);
    const done = (await dispense({ _id: p._id, revision: 1 })).body.prescription;
    expect(done).toMatchObject({ status: 'dispensed', items: [{ dispensedQuantity: 10 }, { dispensedQuantity: 5 }] });
    expect(await quantities()).toEqual({ P1: 0, P2: 46, A1: 45 });
  });
});

describe('two people dispensing at once', () => {
  it('dispenses the same prescription only once', async () => {
    await stock('P1', 100, LATER);
    const p = await prescribe([paracetamol, 10]);
    const results = await Promise.all([pharmacist, secondPharmacist, pharmacist, secondPharmacist].map((c) => dispense(p, {}, c)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409, 409]);
    expect(await quantities()).toEqual({ P1: 90 });
    await expectHistory([['P1', 'dispensed', -10, 90]]);
  });

  it('gives out a partial quantity only once', async () => {
    await stock('P1', 6, LATER);
    const p = await prescribe([paracetamol, 10]);
    const results = await Promise.all(
      [pharmacist, secondPharmacist].map((c) => dispense(p, { allowPartial: true }, c)),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await load(p)).items[0].dispensedQuantity).toBe(6);
  });

  it('never takes stock below zero when two prescriptions need the last of it', async () => {
    await stock('P1', 10, LATER);
    const both = [await prescribe([paracetamol, 8]), await prescribe([paracetamol, 8])];
    const results = await Promise.all(
      both.map((p, i) => dispense(p, { allowPartial: true }, [pharmacist, secondPharmacist][i])),
    );
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    const given = (await Promise.all(both.map(load))).map((p) => p.items[0].dispensedQuantity);
    expect(given.sort()).toEqual([2, 8]);
    expect(await quantities()).toEqual({ P1: 0 });
  });
});

describe('when the doctor edits the record', () => {
  const content = (quantity, notes) => ({
    diagnosis: 'Fever',
    notes,
    prescription: [{ medicineId: paracetamol.id, dose: '1', frequency: 'Daily', duration: '5 days', quantity }],
  });

  it('an outdated screen cannot dispense, and dispensed medicines cannot be reopened', async () => {
    await stock('P1', 100, LATER);
    const doc = await signedIn(app, 'doc1');
    const appointmentId = String((await attended())._id);
    const { record } = (await doc.post('/api/medical-records', { appointmentId, ...content(10, '') })).body;
    const edit = (version, ...args) => doc.put(`/api/medical-records/${record.id}`, { version, ...content(...args) });
    const old = await Prescription.findOne();

    expect((await edit(1, 20, '')).status).toBe(200);
    expect((await dispense(old)).status).toBe(409);
    expect((await dispense(await Prescription.findOne())).status).toBe(200);

    // Correcting the notes leaves the prescription dispensed.
    const notes = await edit(2, 20, 'Better');
    expect(notes.body.record.prescription).toMatchObject({ status: 'dispensed', items: [{ dispensedQuantity: 20 }] });
    const change = await edit(3, 30, '');
    expect(change.status).toBe(409);
    expect(change.body.error).toMatch(/already dispensed/);
    expect(await quantities()).toEqual({ P1: 80 });
  });
});
