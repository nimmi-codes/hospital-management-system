import { afterAll, afterEach, beforeAll, beforeEach, expect, vi } from 'vitest';
import { Admission } from '../src/models/Admission.js';
import { Appointment } from '../src/models/Appointment.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { LabRequest } from '../src/models/LabRequest.js';
import { Leave } from '../src/models/Leave.js';
import { MedicalRecord } from '../src/models/MedicalRecord.js';
import { MedicalRecordVersion } from '../src/models/MedicalRecordVersion.js';
import { Prescription } from '../src/models/Prescription.js';
import { StockBatch } from '../src/models/StockBatch.js';
import { StockMovement } from '../src/models/StockMovement.js';
import { createDepartment } from '../src/services/departmentService.js';
import { createDoctor, saveSchedule } from '../src/services/doctorService.js';
import { createEmployee } from '../src/services/employeeService.js';
import { createPatient } from '../src/services/patientService.js';
import { makeUser, resetData, signedIn, startTestApp, stopTestApp } from './helpers.js';

// Every test starts on Monday 1 March 2027 at 10:07 in Colombo.
const NOW = new Date('2027-03-01T10:07:00+05:30');
export const TODAY = '2027-03-01';
export const TUESDAY = '2027-03-02';
export const NEXT_MONDAY = '2027-03-08';
export const passMinutes = (minutes) => vi.setSystemTime(Date.now() + minutes * 60_000);

export let app;
export let desk; // signed-in receptionist
export let doctor;
export let otherDoctor;
export let patient;
export let otherPatient;

async function addDoctor(number, departmentId, user) {
  const employee = await createEmployee(null, {
    employeeNumber: number,
    fullName: `Dr ${number}`,
    jobTitle: 'Doctor',
    departmentId,
    phone: '0712345678',
    userId: user.id,
  });
  const created = await createDoctor(null, {
    employeeId: employee.id,
    departmentId,
    specialization: 'Heart',
    consultationFee: 100000,
  });
  return saveSchedule(null, created.id, [
    { day: 'monday', start: 9 * 60, end: 12 * 60, slotMinutes: 15 },
    { day: 'tuesday', start: 9 * 60, end: 10 * 60 + 10, slotMinutes: 30 },
  ]);
}

const person = (fullName) => ({ fullName, dateOfBirth: '1980-05-17', gender: 'male', phone: '0712345678', address: '' });

// Two doctors who work Monday 09:00-12:00 (15 min) and Tuesday 09:00-10:10
// (30 min), and two patients. Visits and records are cleared for each test.
export function useAppointmentApp(name) {
  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    app = await startTestApp(name);
    await resetData();
    await makeUser('desk', 'receptionist');
    const users = [await makeUser('doc1', 'doctor'), await makeUser('doc2', 'doctor')];
    const department = await createDepartment(null, { name: 'Cardiology', description: '' });
    doctor = await addDoctor('D001', department.id, users[0]);
    otherDoctor = await addDoctor('D002', department.id, users[1]);
    patient = await createPatient(null, person('Nimal'));
    otherPatient = await createPatient(null, person('Sita'));
    desk = await signedIn(app, 'desk');
  });
  beforeEach(async () => {
    vi.setSystemTime(NOW);
    const models = [
      Admission,
      Appointment,
      AuditLog,
      LabRequest,
      Leave,
      MedicalRecord,
      MedicalRecordVersion,
      Prescription,
      StockBatch,
      StockMovement,
    ];
    await Promise.all(models.map((model) => model.deleteMany({})));
  });
  afterEach(() => vi.setSystemTime(NOW));
  afterAll(async () => {
    await stopTestApp();
    vi.useRealTimers();
  });
}

export const tryBook = (extra = {}) =>
  desk.post('/api/appointments', {
    patientId: patient.id,
    doctorId: doctor.id,
    date: NEXT_MONDAY,
    start: '09:00',
    ...extra,
  });

export async function book(extra) {
  const res = await tryBook(extra);
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.appointment;
}

export async function freeSlots(date, extra = '') {
  const { body } = await desk.get(`/api/appointments/slots?doctorId=${doctor.id}&date=${date}${extra}`);
  return { ...body, starts: body.slots.map((s) => s.start) };
}

// An appointment put straight into the database, already attended.
export const attended = (extra = {}) =>
  Appointment.create({
    patient: patient.id,
    doctor: doctor.id,
    date: TODAY,
    startMinute: 540,
    endMinute: 555,
    status: 'checked_in',
    ...extra,
  });
