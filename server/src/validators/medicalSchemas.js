import { z } from 'zod';
import { ADMISSION_STATUSES } from '../models/Admission.js';
import { MEDICINE_FORMS } from '../models/Medicine.js';
import { today } from '../utils/time.js';
import { active, date, id, money, text, update } from './fields.js';
import { idSchema, listQuery } from './schemas.js';

// Medicines
const medicineFields = {
  name: text('Name', 100),
  strength: text('Strength', 50),
  form: z.enum(MEDICINE_FORMS, { error: 'Choose a form' }),
  unitPrice: money('Unit price'),
  lowStockLevel: z
    .number({ error: 'Low-stock level is required' })
    .int('Low-stock level must be a whole number')
    .min(0, 'Low-stock level cannot be negative')
    .max(1_000_000, 'Low-stock level is too large'),
};
export const createMedicineSchema = z.strictObject({
  ...medicineFields,
  lowStockLevel: medicineFields.lowStockLevel.default(0),
});
export const updateMedicineSchema = update({ ...medicineFields, active });
export const medicineListSchema = z.object({
  ...listQuery,
  activeOnly: z.enum(['', 'true', 'false']).default(''),
});

// Admissions
const notFuture = (label) => date(label).refine((v) => v <= today(), `${label} cannot be in the future`);

export const admitSchema = z.strictObject({
  patientId: id('a patient'),
  doctorId: id('a doctor'),
  appointmentId: id('an appointment').optional(),
  ward: text('Ward', 50),
  bed: text('Bed', 20),
  admittedOn: notFuture('Admission date'),
  dailyCharge: money('Daily charge'),
});
export const dischargeSchema = z.strictObject({ dischargedOn: notFuture('Discharge date') });
export const admissionListSchema = z.object({
  ...listQuery,
  status: z.enum(['', ...ADMISSION_STATUSES], { error: 'Unknown status' }).default(''),
  patientId: id('a patient').optional(),
});

// Medical records
const longText = (label) => z.string({ error: `${label} must be text` }).trim().max(5000, `${label} is too long`);

const recordFields = {
  diagnosis: text('Diagnosis', 2000),
  treatment: longText('Treatment').default(''),
  notes: longText('Notes').default(''),
  prescription: z
    .array(
      z.strictObject({
        medicineId: id('a medicine'),
        dose: text('Dose', 100),
        frequency: text('Frequency', 100),
        duration: text('Duration', 100),
        quantity: z
          .number({ error: 'Quantity is required' })
          .int('Quantity must be a whole number')
          .min(1, 'Quantity must be at least 1')
          .max(10_000, 'Quantity is too large'),
      }),
      { error: 'Prescription must be a list' },
    )
    .max(30, 'Too many medicines')
    .default([]),
};
export const createRecordSchema = z
  .strictObject({
    appointmentId: id('an appointment').optional(),
    admissionId: id('an admission').optional(),
    ...recordFields,
  })
  .refine((v) => Boolean(v.appointmentId) !== Boolean(v.admissionId), {
    path: ['visit'],
    message: 'Choose one appointment or admission',
  });
// `version` is the version the editor started from.
export const updateRecordSchema = z.strictObject({ version: z.number().int().min(1), ...recordFields });
export const recordListSchema = z.object({
  patientId: id('a patient'),
  page: listQuery.page,
  limit: listQuery.limit,
});
export const visitListSchema = z.object({ patientId: id('a patient') });

export { idSchema };
