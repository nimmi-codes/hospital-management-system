import { describe, expect, it } from 'vitest';
import { AuditLog } from '../src/models/AuditLog.js';
import { Doctor } from '../src/models/Doctor.js';
import { makeUser } from './helpers.js';
import { addDoctor, admin, department, employee, post, staff, useStaffApp } from './staffSetup.js';

useStaffApp('staff');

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
