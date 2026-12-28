import { afterAll, beforeAll, beforeEach, expect } from 'vitest';
import { makeUser, resetData, signedIn, startTestApp, stopTestApp } from './helpers.js';

// Set again before every test; importing files always see the current values.
export let admin;
export let department;
export let employee;

export const post = async (url, body) => {
  const res = await admin.post(url, body);
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return Object.values(res.body)[0];
};

export const staff = (employeeNumber, extra = {}) => ({
  employeeNumber,
  fullName: `Person ${employeeNumber}`,
  jobTitle: 'Consultant',
  departmentId: department.id,
  phone: '071 234 5678',
  ...extra,
});

export const addDoctor = () =>
  post('/api/doctors', {
    employeeId: employee.id,
    departmentId: department.id,
    specialization: 'Cardiology',
    consultationFee: '2500.50',
  });

// Starts each test with an administrator, one department and one employee.
export function useStaffApp(name) {
  let app;
  beforeAll(async () => {
    app = await startTestApp(name);
  });
  afterAll(stopTestApp);
  beforeEach(async () => {
    await resetData();
    await makeUser('boss', 'administrator');
    admin = await signedIn(app, 'boss');
    department = await post('/api/departments', { name: 'Cardiology' });
    employee = await post('/api/employees', staff('E001'));
  });
}
