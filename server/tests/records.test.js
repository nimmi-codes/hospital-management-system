import { beforeAll, describe, expect, it } from 'vitest';
import { Admission } from '../src/models/Admission.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { MedicalRecord } from '../src/models/MedicalRecord.js';
import { Medicine } from '../src/models/Medicine.js';
import { Prescription } from '../src/models/Prescription.js';
import { app, attended, doctor, otherDoctor, patient, TODAY, useAppointmentApp } from './appointmentSetup.js';
import { makeUser, signedIn } from './helpers.js';

useAppointmentApp('records');

let doc;
let pharmacist;
let medicine;
beforeAll(async () => {
  await makeUser('pharm', 'pharmacist');
  [doc, pharmacist] = await Promise.all([signedIn(app, 'doc1'), signedIn(app, 'pharm')]);
  const body = { name: 'Paracetamol', strength: '500 mg', form: 'tablet', unitPrice: '2.50' };
  medicine = (await pharmacist.post('/api/medicines', body)).body.medicine;
});

const item = (extra = {}) => ({
  medicineId: medicine.id,
  dose: '1 tablet',
  frequency: 'Three times a day',
  duration: '5 days',
  quantity: 15,
  ...extra,
});
const content = (extra = {}) => ({
  diagnosis: 'Viral fever',
  treatment: 'Rest and fluids',
  notes: 'Review in a week',
  prescription: [item()],
  ...extra,
});
const write = async (extra = {}) => {
  const appointment = await attended();
  const res = await doc.post('/api/medical-records', { appointmentId: String(appointment._id), ...content(extra) });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.record;
};
const edit = (record, extra = {}, version = record.version) =>
  doc.put(`/api/medical-records/${record.id}`, { version, ...content(extra) });

describe('medicines', () => {
  it('keeps the price in cents and refuses the same medicine twice', async () => {
    expect(medicine.unitPriceCents).toBe(250);
    const same = { name: 'PARACETAMOL', strength: '500 MG', form: 'tablet', unitPrice: '3' };
    expect((await pharmacist.post('/api/medicines', same)).status).toBe(409);
  });
});

describe('medical records', () => {
  it('are created for an appointment, with a pending prescription', async () => {
    const record = await write();
    expect(record).toMatchObject({
      diagnosis: 'Viral fever',
      visitDate: TODAY,
      visitType: 'outpatient',
      version: 1,
      patient: { fullName: 'Nimal' },
      doctor: { fullName: 'Dr D001' },
      prescription: { status: 'pending', items: [{ name: 'Paracetamol', strength: '500 mg', quantity: 15 }] },
    });
  });

  it('are created for an admission, as inpatient, more than once', async () => {
    const admission = await Admission.create({
      patient: patient.id,
      doctor: otherDoctor.id,
      ward: 'A',
      bed: '1',
      wardKey: 'a',
      bedKey: '1',
      admittedOn: '2027-02-25',
      dailyChargeCents: 100,
    });
    for (let i = 0; i < 2; i++) {
      const res = await doc.post('/api/medical-records', { admissionId: String(admission._id), ...content() });
      expect(res.status).toBe(201);
      // Written by the doctor who is signed in, not the admitting one.
      expect(res.body.record).toMatchObject({ visitType: 'inpatient', doctor: { fullName: 'Dr D001' } });
    }
  });

  it('need exactly one visit, which the patient attended', async () => {
    expect((await doc.post('/api/medical-records', content())).body.fields.visit).toBeDefined();
    const id = String((await attended())._id);
    expect((await doc.post('/api/medical-records', { appointmentId: id, admissionId: id, ...content() })).status).toBe(400);
    const booked = await attended({ status: 'scheduled', startMinute: 600 });
    const res = await doc.post('/api/medical-records', { appointmentId: String(booked._id), ...content() });
    expect(res.status).toBe(400);
    expect(await MedicalRecord.countDocuments()).toBe(0);
  });

  it('are limited to one per appointment', async () => {
    const appointmentId = String((await attended())._id);
    const send = () => doc.post('/api/medical-records', { appointmentId, ...content() });
    const results = await Promise.all([send(), send()]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await Prescription.countDocuments()).toBe(1);
  });

  it('validate the diagnosis and every prescribed medicine', async () => {
    const appointmentId = String((await attended())._id);
    const bad = content({ diagnosis: ' ', prescription: [item({ dose: '', quantity: 0 })] });
    const res = await doc.post('/api/medical-records', { appointmentId, ...bad });
    expect(Object.keys(res.body.fields).sort()).toEqual(['diagnosis', 'prescription.0.dose', 'prescription.0.quantity']);
    const unknown = content({ prescription: [item({ medicineId: '0123456789abcdef01234567' })] });
    expect((await doc.post('/api/medical-records', { appointmentId, ...unknown })).status).toBe(400);
  });

  it('do not accept a deactivated medicine, unless it was already prescribed', async () => {
    const record = await write();
    await Medicine.updateOne({ _id: medicine.id }, { active: false });
    const appointment = await attended({ startMinute: 600 });
    const fresh = await doc.post('/api/medical-records', { appointmentId: String(appointment._id), ...content() });
    const edited = await edit(record);
    await Medicine.updateOne({ _id: medicine.id }, { active: true });
    expect([fresh.status, edited.status]).toEqual([400, 200]);
  });
});

describe('editing a record', () => {
  it('keeps every earlier version, prescription included', async () => {
    const record = await write();
    const second = (await edit(record, { diagnosis: 'Dengue', prescription: [item({ quantity: 20 })] })).body.record;
    const third = (await edit(second, { diagnosis: 'Dengue, day 3' })).body.record;

    expect(third).toMatchObject({ version: 3, diagnosis: 'Dengue, day 3' });
    expect(third.earlierVersions.map((v) => [v.version, v.diagnosis, v.prescription[0].quantity])).toEqual([
      [2, 'Dengue', 20],
      [1, 'Viral fever', 15],
    ]);
    expect(third.earlierVersions[0].savedBy).toBe('Test doc1');
  });

  it('cancels the prescription when all medicines are removed, and restores it', async () => {
    const record = await write();
    const without = (await edit(record, { prescription: [] })).body.record;
    expect(without.prescription).toBeNull();
    expect((await Prescription.findOne()).status).toBe('cancelled');
    expect((await edit(without)).body.record.prescription.status).toBe('pending');
    expect(await Prescription.countDocuments()).toBe(1);
  });

  it('refuses an edit based on an old version, also when sent together', async () => {
    const record = await write();
    const results = await Promise.all([edit(record, { notes: 'A' }), edit(record, { notes: 'B' })]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await edit(record, {}, 1)).status).toBe(409);
    expect((await MedicalRecord.findById(record.id)).version).toBe(2);
  });
});

describe('treatment history and audit', () => {
  it('lists all records of the patient in date order, newest first', async () => {
    for (const [date, by] of [['2027-02-10', doctor], ['2027-02-20', otherDoctor], ['2027-01-05', doctor]]) {
      const appointment = await attended({ date, doctor: by.id });
      const base = { patient: patient.id, doctor: by.id, diagnosis: date, visitDate: date };
      const user = await AuditLog.db.model('User').findOne({ username: 'doc1' });
      await MedicalRecord.create({ ...base, appointment: appointment._id, savedBy: user._id, savedAt: new Date() });
    }
    const { body } = await doc.get(`/api/medical-records?patientId=${patient.id}`);
    expect(body.items.map((r) => r.visitDate)).toEqual(['2027-02-20', '2027-02-10', '2027-01-05']);
    expect(body.items.map((r) => r.canEdit)).toEqual([false, true, true]);
  });

  it('audits records and prescriptions without medical details', async () => {
    await edit(await write(), { diagnosis: 'Dengue', prescription: [item({ quantity: 20 })] });
    const log = await AuditLog.find({ recordType: { $in: ['MedicalRecord', 'Prescription'] } }).lean();
    expect(log.map((e) => `${e.recordType} ${e.action}`).sort()).toEqual([
      'MedicalRecord create',
      'MedicalRecord update',
      'Prescription create',
      'Prescription update',
    ]);
    expect(JSON.stringify(log)).not.toMatch(/Dengue|fever|Paracetamol/i);
  });
});
