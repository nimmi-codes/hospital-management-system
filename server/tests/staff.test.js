import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Attendance } from '../src/models/Attendance.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { Doctor } from '../src/models/Doctor.js';
import { Leave } from '../src/models/Leave.js';
import { today } from '../src/utils/time.js';
import { makeUser, resetData, signedIn, startTestApp, stopTestApp } from './helpers.js';

let app;
let admin;
let department;
let employee;

beforeAll(async () => {
  app = await startTestApp('staff');
});
afterAll(stopTestApp);

const post = async (url, body) => {
  const res = await admin.post(url, body);
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return Object.values(res.body)[0];
};

const staff = (employeeNumber, extra = {}) => ({
  employeeNumber,
  fullName: `Person ${employeeNumber}`,
  jobTitle: 'Consultant',
  departmentId: department.id,
  phone: '071 234 5678',
  ...extra,
});

const addDoctor = () =>
  post('/api/doctors', {
    employeeId: employee.id,
    departmentId: department.id,
    specialization: 'Cardiology',
    consultationFee: '2500.50',
  });

beforeEach(async () => {
  await resetData();
  await makeUser('boss', 'administrator');
  admin = await signedIn(app, 'boss');
  department = await post('/api/departments', { name: 'Cardiology' });
  employee = await post('/api/employees', staff('E001'));
});

describe('departments', () => {
  it('adds, edits and deactivates, with an audit entry for each', async () => {
    const edited = await admin.patch(`/api/departments/${department.id}`, { name: 'Heart Unit', active: false });
    expect(edited.body.department).toMatchObject({ name: 'Heart Unit', active: false });
    expect((await admin.get('/api/departments?activeOnly=true')).body.total).toBe(0);
    expect((await admin.get('/api/departments?q=heart')).body.total).toBe(1);

    const log = await AuditLog.find({ recordType: 'Department' }).sort({ _id: 1 }).lean();
    expect(log.map((e) => e.action)).toEqual(['create', 'update']);
  });

  it('rejects a duplicate name in any letter case', async () => {
    const res = await admin.post('/api/departments', { name: 'CARDIOLOGY' });
    expect(res.status).toBe(409);
    expect(res.body.fields.name).toBeDefined();
  });

  it('cannot be newly assigned once deactivated', async () => {
    await admin.patch(`/api/departments/${department.id}`, { active: false });
    const res = await admin.post('/api/employees', staff('E002'));
    expect(res.status).toBe(400);
    expect(res.body.fields.departmentId).toBeDefined();
    // Staff already in it can still be edited.
    const edit = await admin.patch(`/api/employees/${employee.id}`, { departmentId: department.id, jobTitle: 'Lead' });
    expect(edit.status).toBe(200);
  });
});

describe('employees', () => {
  it('validates input and keeps employee numbers unique', async () => {
    const bad = await admin.post('/api/employees', { employeeNumber: '!', phone: 'abc', email: 'x' });
    expect(Object.keys(bad.body.fields).sort()).toEqual(
      ['departmentId', 'email', 'employeeNumber', 'fullName', 'jobTitle', 'phone'],
    );
    expect((await admin.post('/api/employees', staff('e001'))).status).toBe(409);
  });

  it('links at most one employee to a user account, and can unlink', async () => {
    const user = await makeUser('nina');
    const linked = await admin.patch(`/api/employees/${employee.id}`, { userId: user.id });
    expect(linked.body.employee.user).toEqual({ id: user.id, username: 'nina' });

    const second = await admin.post('/api/employees', staff('E002', { userId: user.id }));
    expect(second.status).toBe(409);
    expect(second.body.fields.userId).toBeDefined();

    await admin.patch(`/api/employees/${employee.id}`, { userId: null });
    await post('/api/employees', staff('E002', { userId: user.id }));
    // Any number of employees may have no account.
    await post('/api/employees', staff('E003'));
  });
});

describe('doctors', () => {
  it('stores the fee as whole cents', async () => {
    const doctor = await addDoctor();
    expect(doctor.consultationFeeCents).toBe(250050);
    const edited = await admin.patch(`/api/doctors/${doctor.id}`, { consultationFee: '0.29' });
    expect(edited.body.doctor.consultationFeeCents).toBe(29);
    for (const consultationFee of ['-1', '1.999', 'free', 100]) {
      expect((await admin.patch(`/api/doctors/${doctor.id}`, { consultationFee })).status).toBe(400);
    }
  });

  it('allows one doctor record per employee', async () => {
    await addDoctor();
    const res = await admin.post('/api/doctors', {
      employeeId: employee.id,
      departmentId: department.id,
      specialization: 'Other',
      consultationFee: '1',
    });
    expect(res.status).toBe(409);
  });

  it('is deactivated with its employee and cannot be reactivated alone', async () => {
    const doctor = await addDoctor();
    await admin.patch(`/api/employees/${employee.id}`, { active: false });
    expect((await Doctor.findById(doctor.id)).active).toBe(false);
    expect((await admin.patch(`/api/doctors/${doctor.id}`, { active: true })).status).toBe(400);
  });
});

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

describe('leave', () => {
  const leave = (startDate, endDate, extra = {}) =>
    admin.post('/api/leave', { employeeId: employee.id, startDate, endDate, type: 'annual', reason: 'Family', ...extra });

  it('starts as pending and can be approved or rejected', async () => {
    const { body } = await leave('2027-01-10', '2027-01-12');
    expect(body.leave.status).toBe('pending');
    const res = await admin.patch(`/api/leave/${body.leave.id}`, { status: 'approved' });
    expect(res.body.leave.status).toBe('approved');
  });

  it.each([
    ['the same dates', '2027-01-10', '2027-01-12'],
    ['a shared first day', '2027-01-08', '2027-01-10'],
    ['a shared last day', '2027-01-12', '2027-01-15'],
    ['dates inside', '2027-01-11', '2027-01-11'],
    ['dates around', '2027-01-01', '2027-01-31'],
  ])('rejects %s', async (label, start, end) => {
    await leave('2027-01-10', '2027-01-12');
    expect((await leave(start, end)).status).toBe(409);
  });

  it('allows adjoining dates and dates of rejected leave', async () => {
    await leave('2027-01-10', '2027-01-12');
    expect((await leave('2027-01-13', '2027-01-14')).status).toBe(201);
    expect((await leave('2027-02-01', '2027-02-02', { status: 'rejected' })).status).toBe(201);
    expect((await leave('2027-02-01', '2027-02-02')).status).toBe(201);
  });

  it('checks again when dates change or rejected leave is reopened', async () => {
    const rejected = (await leave('2027-03-01', '2027-03-05', { status: 'rejected' })).body.leave;
    const other = (await leave('2027-03-03', '2027-03-04')).body.leave;
    expect((await admin.patch(`/api/leave/${rejected.id}`, { status: 'approved' })).status).toBe(409);
    expect((await admin.patch(`/api/leave/${other.id}`, { endDate: '2027-03-02' })).status).toBe(400);
    expect((await admin.patch(`/api/leave/${other.id}`, { endDate: '2027-03-06' })).status).toBe(200);
  });

  it('accepts only one of several overlapping requests sent together', async () => {
    const results = await Promise.all([1, 2, 3, 4].map(() => leave('2027-04-01', '2027-04-03')));
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409]);
    expect(await Leave.countDocuments()).toBe(1);
  });

  it('keeps the reason out of the audit log', async () => {
    await leave('2027-05-01', '2027-05-01', { type: 'sick', reason: 'Dengue fever' });
    expect(JSON.stringify(await AuditLog.find().lean())).not.toContain('Dengue');
  });
});
