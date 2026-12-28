import { z } from 'zod';
import { ATTENDANCE_STATUSES } from '../models/Attendance.js';
import { WEEK_DAYS } from '../models/Doctor.js';
import { LEAVE_STATUSES, LEAVE_TYPES } from '../models/Leave.js';
import { toMinutes } from '../utils/time.js';
import { idSchema, listQuery } from './schemas.js';

const text = (label, max) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} is too long`);

const id = (label) => z.string({ error: `Choose ${label}` }).regex(/^[a-f0-9]{24}$/i, `Choose ${label}`);
const active = z.boolean({ error: 'Active must be true or false' });

const date = (label) =>
  z.iso.date({ error: `${label} must be a valid date (YYYY-MM-DD)` });

const update = (shape) =>
  z
    .strictObject(shape)
    .partial()
    .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

// Departments
const departmentFields = {
  name: text('Name', 80),
  description: z.string().trim().max(500, 'Description is too long'),
};
export const createDepartmentSchema = z.strictObject({
  ...departmentFields,
  description: departmentFields.description.default(''),
});
export const updateDepartmentSchema = update({ ...departmentFields, active });

// Employees
const employeeFields = {
  employeeNumber: z
    .string({ error: 'Employee number is required' })
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{2,20}$/, 'Employee number must be 2-20 letters, numbers or dashes'),
  fullName: text('Full name', 100),
  jobTitle: text('Job title', 80),
  departmentId: id('a department'),
  phone: z
    .string({ error: 'Phone is required' })
    .trim()
    .regex(/^\+?[0-9 ()-]{7,20}$/, 'Enter a valid phone number'),
  email: z.union([z.literal(''), z.email()], { error: 'Enter a valid email address' }),
  // null removes the link to a user account.
  userId: id('a user account').nullable(),
};
export const createEmployeeSchema = z.strictObject({
  ...employeeFields,
  email: employeeFields.email.default(''),
  userId: employeeFields.userId.default(null),
});
export const updateEmployeeSchema = update({ ...employeeFields, active });

// Doctors. The fee arrives as text, such as "1500.50", and is stored as cents.
const fee = z
  .string({ error: 'Consultation fee is required' })
  .trim()
  .regex(/^\d{1,9}(\.\d{1,2})?$/, 'Consultation fee must be an amount such as 1500 or 1500.50')
  .transform((value) => {
    const [whole, cents = ''] = value.split('.');
    return Number(whole) * 100 + Number(cents.padEnd(2, '0'));
  });
const doctorFields = {
  specialization: text('Specialization', 100),
  departmentId: id('a department'),
  consultationFee: fee,
};
export const createDoctorSchema = z.strictObject({ employeeId: id('an employee'), ...doctorFields });
export const updateDoctorSchema = update({ ...doctorFields, active });

// Schedules
const time = (label) =>
  z
    .string({ error: `${label} is required` })
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, `${label} must be a time such as 09:30`)
    .transform(toMinutes);

const workingPeriod = z
  .strictObject({
    day: z.enum(WEEK_DAYS, { error: 'Choose a day' }),
    start: time('Start time'),
    end: time('End time'),
    slotMinutes: z
      .number({ error: 'Slot length is required' })
      .int('Slot length must be whole minutes')
      .min(5, 'Slot length must be at least 5 minutes')
      .max(240, 'Slot length must be 240 minutes or less'),
  })
  .refine((p) => p.end > p.start, 'End time must be after start time')
  .refine((p) => p.end <= p.start || p.end - p.start >= p.slotMinutes, 'Slot length is longer than the working period');

export const scheduleSchema = z.strictObject({
  schedule: z.array(workingPeriod, { error: 'Schedule must be a list' }).max(50, 'Too many working periods'),
});

// Attendance
const attendanceStatus = z.enum(ATTENDANCE_STATUSES, { error: 'Choose present, absent or leave' });
export const createAttendanceSchema = z.strictObject({
  employeeId: id('an employee'),
  date: date('Date'),
  status: attendanceStatus,
});
export const updateAttendanceSchema = z.strictObject({ status: attendanceStatus });

// Leave
const leaveFields = {
  startDate: date('Start date'),
  endDate: date('End date'),
  type: z.enum(LEAVE_TYPES, { error: 'Choose a leave type' }),
  reason: text('Reason', 500),
  status: z.enum(LEAVE_STATUSES, { error: 'Choose a valid status' }),
};
export const createLeaveSchema = z.strictObject({
  employeeId: id('an employee'),
  ...leaveFields,
  status: leaveFields.status.default('pending'),
});
export const updateLeaveSchema = update(leaveFields);

// Lists
export const departmentListSchema = z.object({
  ...listQuery,
  // "true" leaves out deactivated departments, for choosing one in a form.
  activeOnly: z.enum(['', 'true', 'false']).default(''),
});
export const employeeListSchema = departmentListSchema;
export const doctorListSchema = z.object(listQuery);
export const attendanceListSchema = z.object({ ...listQuery, date: z.union([z.literal(''), date('Date')]).default('') });
export const leaveListSchema = z.object({
  ...listQuery,
  status: z.enum(['', ...LEAVE_STATUSES], { error: 'Unknown status' }).default(''),
});

export { idSchema };
