import { beforeEach, describe, expect, it } from 'vitest';
import { Attendance } from '../src/models/Attendance.js';
import { Doctor } from '../src/models/Doctor.js';
import { today } from '../src/utils/time.js';
import { addDoctor, admin, employee, post, useStaffApp } from './staffSetup.js';

useStaffApp('schedule');

describe('doctor schedule', () => {
  const period = (day, start, end, slotMinutes = 15) => ({ day, start, end, slotMinutes });
  let url;
  beforeEach(async () => {
    url = `/api/doctors/${(await addDoctor()).id}/schedule`;
  });

  it('saves a week, sorted, allowing periods that only touch', async () => {
    const res = await admin.put(url, {
      schedule: [
        period('tuesday', '09:00', '12:00'),
        period('monday', '12:00', '15:00'),
        period('monday', '09:00', '12:00'),
      ],
    });
    expect(res.status).toBe(200);
    expect(res.body.doctor.schedule.map((p) => `${p.day} ${p.start}`)).toEqual(
      ['monday 09:00', 'monday 12:00', 'tuesday 09:00'],
    );
  });

  it.each([
    ['partly overlapping', '09:00', '12:00', '11:45', '14:00'],
    ['contained', '09:00', '17:00', '10:00', '11:00'],
    ['identical', '09:00', '12:00', '09:00', '12:00'],
  ])('rejects %s times on the same day and keeps the old schedule', async (label, s1, e1, s2, e2) => {
    await admin.put(url, { schedule: [period('friday', '08:00', '09:00')] });
    const res = await admin.put(url, { schedule: [period('monday', s2, e2), period('monday', s1, e1)] });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Monday: .* overlaps /);
    expect((await Doctor.findOne()).schedule).toHaveLength(1);
  });

  it.each([
    ['end before start', period('monday', '12:00', '09:00')],
    ['slot longer than the period', period('monday', '09:00', '09:30', 60)],
    ['bad time', period('monday', '25:00', '26:00')],
    ['bad day', period('someday', '09:00', '10:00')],
  ])('rejects %s', async (label, bad) => {
    expect((await admin.put(url, { schedule: [bad] })).status).toBe(400);
  });
});

describe('attendance', () => {
  const mark = (date, status = 'present') => admin.post('/api/attendance', { employeeId: employee.id, date, status });

  it('allows only one record per employee per day, even when sent together', async () => {
    const results = await Promise.all([mark('2026-03-02'), mark('2026-03-02', 'absent'), mark('2026-03-02', 'leave')]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    expect(await Attendance.countDocuments()).toBe(1);
    expect((await mark('2026-03-03')).status).toBe(201);
  });

  it('can be corrected', async () => {
    const { body } = await mark('2026-03-02');
    const res = await admin.patch(`/api/attendance/${body.attendance.id}`, { status: 'absent' });
    expect(res.body.attendance.status).toBe('absent');
  });

  it('accepts today but no future, impossible or unknown values', async () => {
    expect((await mark(today())).status).toBe(201);
    expect((await mark('2999-01-01')).status).toBe(400);
    expect((await mark('2026-02-30')).status).toBe(400);
    expect((await mark('2026-03-02', 'late')).status).toBe(400);
  });
});
