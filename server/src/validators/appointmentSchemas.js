import { z } from 'zod';
import { APPOINTMENT_STATUSES } from '../models/Appointment.js';
import { daysBetween, toMinutes } from '../utils/time.js';
import { date, id, text } from './fields.js';
import { idSchema, listQuery } from './schemas.js';

const start = z
  .string({ error: 'Choose a time' })
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Choose a time')
  .transform(toMinutes);

export const bookSchema = z.strictObject({
  patientId: id('a patient'),
  doctorId: id('a doctor'),
  date: date('Date'),
  start,
});
export const rescheduleSchema = z.strictObject({ date: date('Date'), start });

export const statusSchema = z
  .strictObject({
    status: z.enum(APPOINTMENT_STATUSES, { error: 'Choose a valid status' }),
    reason: text('Reason', 300).optional(),
  })
  .refine((v) => v.status !== 'cancelled' || v.reason, { path: ['reason'], message: 'Reason is required' })
  .refine((v) => v.status === 'cancelled' || !v.reason, {
    path: ['reason'],
    message: 'A reason is only for cancelling',
  });

export const slotsSchema = z.object({
  doctorId: id('a doctor'),
  date: date('Date'),
  // When rescheduling: the appointment being moved does not block itself.
  appointmentId: id('an appointment').optional(),
});

const range = (maxDays) =>
  z
    .object({
      from: date('From'),
      to: date('To'),
      doctorId: z.union([z.literal(''), id('a doctor')]).default(''),
    })
    .refine((v) => v.to >= v.from && daysBetween(v.from, v.to) < maxDays, `Choose a range of up to ${maxDays} days`);

export const calendarSchema = range(7);
// Six whole weeks: the most a month view shows.
export const summarySchema = range(42);

export const patientAppointmentsSchema = z.object({
  patientId: id('a patient'),
  page: listQuery.page,
  limit: listQuery.limit,
});
export const doctorChoiceSchema = z.object(listQuery);

export { idSchema };
