import mongoose from 'mongoose';
import { beforeAll, expect } from 'vitest';
import { Prescription } from '../src/models/Prescription.js';
import { StockBatch } from '../src/models/StockBatch.js';
import { StockMovement } from '../src/models/StockMovement.js';
import { createMedicine } from '../src/services/medicineService.js';
import { app, doctor, patient, useAppointmentApp } from './appointmentSetup.js';
import { makeUser, signedIn } from './helpers.js';

export let pharmacist;
export let secondPharmacist;
export let paracetamol; // low-stock level 10
export let amoxicillin; // low-stock level 0

export function usePharmacyApp(name) {
  useAppointmentApp(name);
  beforeAll(async () => {
    await makeUser('pharm', 'pharmacist');
    await makeUser('pharm2', 'pharmacist');
    [pharmacist, secondPharmacist] = await Promise.all([signedIn(app, 'pharm'), signedIn(app, 'pharm2')]);
    const base = { form: 'tablet', strength: '500 mg', unitPrice: 250 };
    paracetamol = await createMedicine(null, { ...base, name: 'Paracetamol', lowStockLevel: 10 });
    amoxicillin = await createMedicine(null, { ...base, name: 'Amoxicillin', lowStockLevel: 0 });
  });
}

export const receive = (batchNumber, quantity, expiryDate, extra = {}) =>
  pharmacist.post('/api/stock/batches', {
    medicineId: paracetamol.id,
    batchNumber,
    quantity,
    expiryDate,
    receivedOn: '2027-02-01',
    ...extra,
  });

// Puts a batch straight into the database, which also allows expired ones.
export async function stock(batchNumber, quantity, expiryDate, medicine = paracetamol) {
  const details = { batchNumber, batchKey: batchNumber.toLowerCase(), quantity, expiryDate, receivedOn: '2026-01-01' };
  return StockBatch.create({ medicine: medicine.id, ...details });
}

export function prescribe(...lines) {
  const items = lines.map(([medicine, quantity]) => ({
    medicine: medicine.id,
    name: medicine.name,
    strength: medicine.strength,
    form: medicine.form,
    dose: '1 tablet',
    frequency: 'Daily',
    duration: '5 days',
    quantity,
  }));
  return Prescription.create({ record: new mongoose.Types.ObjectId(), patient: patient.id, doctor: doctor.id, items });
}

export const dispense = ({ _id, revision }, body = {}, client = pharmacist) =>
  client.post(`/api/prescriptions/${_id}/dispense`, { revision, ...body });

export async function quantities() {
  const batches = await StockBatch.find().sort({ batchKey: 1 }).lean();
  return Object.fromEntries(batches.map((b) => [b.batchNumber, b.quantity]));
}

// The history must explain every change since a batch was put in the database.
export async function expectHistory(expected) {
  const movements = await StockMovement.find().sort({ _id: 1 }).populate('batch', 'batchNumber').lean();
  expect(movements.map((m) => [m.batch.batchNumber, m.type, m.change, m.balance])).toEqual(expected);
}
