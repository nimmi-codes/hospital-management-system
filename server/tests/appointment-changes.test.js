import { describe, expect, it } from 'vitest';
import { Appointment } from '../src/models/Appointment.js';
import { AuditLog } from '../src/models/AuditLog.js';
import {
  book,
  desk,
  freeSlots,
  NEXT_MONDAY,
  otherPatient,
  passMinutes,
  TODAY,
  TUESDAY,
  useAppointmentApp,
} from './appointmentSetup.js';

useAppointmentApp('appt_changes');

const move = (id, date, start) => desk.patch(`/api/appointments/${id}/reschedule`, { date, start });
const setStatus = (id, status, reason) => desk.patch(`/api/appointments/${id}/status`, { status, reason });

describe('rescheduling', () => {
  it('moves the appointment, frees the old slot and takes the new one', async () => {
    const { id } = await book();
    const res = await move(id, TUESDAY, '09:30');
    expect(res.body.appointment).toMatchObject({ id, date: TUESDAY, start: '09:30', end: '10:00', status: 'scheduled' });
    expect((await freeSlots(NEXT_MONDAY)).starts).toContain('09:00');
    expect((await freeSlots(TUESDAY)).starts).toEqual(['09:00']);
    expect(await AuditLog.countDocuments({ recordType: 'Appointment', action: 'update' })).toBe(1);
  });

  it('refuses a taken, past or off-schedule time and keeps the old one', async () => {
    const { id } = await book();
    await book({ patientId: otherPatient.id, start: '09:15' });
    expect((await move(id, NEXT_MONDAY, '09:15')).status).toBe(409);
    expect((await move(id, TODAY, '09:00')).status).toBe(409);
    expect((await move(id, NEXT_MONDAY, '13:00')).status).toBe(409);
    expect(await Appointment.findById(id)).toMatchObject({ date: NEXT_MONDAY, startMinute: 540 });
  });

  it('lets only one of two appointments move into the same slot', async () => {
    const first = await book();
    const second = await book({ patientId: otherPatient.id, start: '09:15' });
    const results = await Promise.all([first, second].map(({ id }) => move(id, NEXT_MONDAY, '10:00')));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('is only for scheduled appointments', async () => {
    const { id } = await book();
    await setStatus(id, 'cancelled', 'Patient asked');
    expect((await move(id, NEXT_MONDAY, '10:00')).status).toBe(409);
  });
});

describe('cancelling', () => {
  it('needs a reason', async () => {
    const { id } = await book();
    for (const reason of [undefined, '   ']) {
      const res = await setStatus(id, 'cancelled', reason);
      expect(res.status).toBe(400);
      expect(res.body.fields.reason).toBe('Reason is required');
    }
    expect((await Appointment.findById(id)).status).toBe('scheduled');
  });

  it('keeps the record, frees the slot for someone else and logs no reason', async () => {
    const { id } = await book();
    const res = await setStatus(id, 'cancelled', 'Feeling better');
    expect(res.body.appointment).toMatchObject({ status: 'cancelled', cancelReason: 'Feeling better', nextStatuses: [] });
    await book({ patientId: otherPatient.id });
    expect(await Appointment.countDocuments()).toBe(2);
    expect(JSON.stringify(await AuditLog.find().lean())).not.toContain('Feeling');
  });
});

describe('status', () => {
  it('goes from scheduled to checked in to completed, and then stays', async () => {
    const { id } = await book({ date: TODAY, start: '10:15' });
    expect((await setStatus(id, 'completed')).status).toBe(409);
    expect((await setStatus(id, 'checked_in')).body.appointment.nextStatuses).toEqual(['completed', 'cancelled']);
    expect((await setStatus(id, 'no_show')).status).toBe(409);
    expect((await setStatus(id, 'completed')).body.appointment.status).toBe('completed');
    for (const status of ['scheduled', 'checked_in', 'no_show']) expect((await setStatus(id, status)).status).toBe(409);
    expect((await setStatus(id, 'cancelled', 'Late')).status).toBe(409);
  });

  it('allows a no show only after the start time', async () => {
    const { id } = await book({ date: TODAY, start: '10:15' });
    expect((await setStatus(id, 'no_show')).status).toBe(409);
    passMinutes(9);
    expect((await setStatus(id, 'no_show')).body.appointment.status).toBe('no_show');
  });

  it('does not allow checking in before the day', async () => {
    const { id } = await book();
    expect((await setStatus(id, 'checked_in')).status).toBe(409);
  });

  it('applies only one of two conflicting changes made together', async () => {
    const { id } = await book({ date: TODAY, start: '10:15' });
    await setStatus(id, 'checked_in');
    const results = await Promise.all([setStatus(id, 'completed'), setStatus(id, 'cancelled', 'Left')]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });
});
