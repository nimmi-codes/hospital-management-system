import { describe, expect, it } from 'vitest';
import { Appointment } from '../src/models/Appointment.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { Doctor } from '../src/models/Doctor.js';
import { Leave } from '../src/models/Leave.js';
import {
  book,
  doctor,
  freeSlots,
  NEXT_MONDAY,
  otherDoctor,
  otherPatient,
  patient,
  TODAY,
  tryBook,
  TUESDAY,
  useAppointmentApp,
} from './appointmentSetup.js';

useAppointmentApp('appt_booking');

describe('free slots', () => {
  it('follow the schedule and its slot length', async () => {
    const monday = await freeSlots(NEXT_MONDAY);
    expect(monday.slots).toHaveLength(12);
    expect(monday.slots[0]).toEqual({ start: '09:00', end: '09:15' });
    expect(monday.starts.at(-1)).toBe('11:45');
    // 10:00-10:30 would run past the end at 10:10.
    expect((await freeSlots(TUESDAY)).starts).toEqual(['09:00', '09:30']);
  });

  it('leave out times that have passed', async () => {
    expect((await freeSlots(TODAY)).starts).toEqual(['10:15', '10:30', '10:45', '11:00', '11:15', '11:30', '11:45']);
    expect(await freeSlots('2027-02-22')).toMatchObject({ slots: [], reason: expect.stringMatching(/past/) });
  });

  it('are not offered on a day off', async () => {
    expect(await freeSlots('2027-03-03')).toMatchObject({ slots: [], reason: expect.stringMatching(/does not work/) });
  });

  it('are not offered during approved leave, but are during pending leave', async () => {
    const { employee } = await Doctor.findById(doctor.id);
    const leave = await Leave.create({
      employee,
      startDate: '2027-03-05',
      endDate: NEXT_MONDAY,
      type: 'annual',
      reason: 'Trip',
      status: 'pending',
    });
    expect((await freeSlots(NEXT_MONDAY)).slots).toHaveLength(12);
    await Leave.updateOne({ _id: leave._id }, { status: 'approved' });
    expect(await freeSlots(NEXT_MONDAY)).toMatchObject({ slots: [], reason: expect.stringMatching(/on leave/) });
    expect((await tryBook()).status).toBe(409);
  });

  it('leave out times that overlap a booking made with another slot length', async () => {
    await Appointment.create({
      patient: patient.id,
      doctor: doctor.id,
      date: NEXT_MONDAY,
      startMinute: 9 * 60 + 10,
      endMinute: 9 * 60 + 40,
    });
    expect((await freeSlots(NEXT_MONDAY)).starts[0]).toBe('09:45');
  });
});

describe('booking', () => {
  it('books a free slot, takes it off the list and audits it', async () => {
    const appointment = await book();
    expect(appointment).toMatchObject({ start: '09:00', end: '09:15', status: 'scheduled', patient: { fullName: 'Nimal' } });
    expect((await freeSlots(NEXT_MONDAY)).starts).not.toContain('09:00');
    expect(await AuditLog.countDocuments({ recordType: 'Appointment', action: 'create' })).toBe(1);
  });

  it.each([
    ['in the past', { date: TODAY, start: '09:00' }],
    ['outside working hours', { start: '12:00' }],
    ['between slots', { start: '09:05' }],
    ['on a day off', { date: '2027-03-03' }],
  ])('refuses a time %s', async (label, extra) => {
    expect((await tryBook(extra)).status).toBe(409);
    expect(await Appointment.countDocuments()).toBe(0);
  });

  it('refuses missing details and unknown people', async () => {
    const res = await tryBook({ patientId: '', start: 'soon' });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.fields).sort()).toEqual(['patientId', 'start']);
    expect((await tryBook({ patientId: '0123456789abcdef01234567' })).status).toBe(404);
  });
});

describe('double booking', () => {
  it('refuses a taken slot, but not the same time with another doctor', async () => {
    await book();
    const second = await tryBook({ patientId: otherPatient.id });
    expect(second.status).toBe(409);
    expect(second.body.fields.start).toMatch(/not available/);
    await book({ patientId: otherPatient.id, doctorId: otherDoctor.id });
  });

  it('lets only one of eight simultaneous bookings through', async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => tryBook()));
    expect(results.map((r) => r.status).sort()).toEqual([201, ...Array(7).fill(409)]);
    expect(await Appointment.countDocuments()).toBe(1);
  });

  it('is refused by the database index itself, without the service checks', async () => {
    const slot = { patient: patient.id, doctor: doctor.id, date: NEXT_MONDAY, startMinute: 540, endMinute: 555 };
    await Appointment.create(slot);
    await expect(Appointment.create(slot)).rejects.toMatchObject({ code: 11000 });
    await Appointment.create({ ...slot, status: 'cancelled', holdsSlot: false });
  });
});
