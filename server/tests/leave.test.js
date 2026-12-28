import { describe, expect, it } from 'vitest';
import { AuditLog } from '../src/models/AuditLog.js';
import { Leave } from '../src/models/Leave.js';
import { admin, employee, post, useStaffApp } from './staffSetup.js';

useStaffApp('leave');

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
