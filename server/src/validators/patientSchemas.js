import { z } from 'zod';
import { GENDERS } from '../models/Patient.js';
import { today } from '../utils/time.js';
import { date, phone, text, update } from './fields.js';
import { idSchema, listQuery } from './schemas.js';

const address = z.string({ error: 'Address must be text' }).trim().max(300, 'Address is too long');

const patientFields = {
  fullName: text('Full name', 100),
  dateOfBirth: date('Date of birth')
    .refine((v) => v <= today(), 'Date of birth cannot be in the future')
    .refine((v) => v >= '1900-01-01', 'Date of birth is too long ago'),
  gender: z.enum(GENDERS, { error: 'Choose a gender' }),
  phone,
  address,
};

export const createPatientSchema = z.strictObject({ ...patientFields, address: address.default('') });
export const updatePatientSchema = update(patientFields);
export const patientListSchema = z.object(listQuery);
export const documentListSchema = z.object({ page: listQuery.page, limit: listQuery.limit });

// The name comes from the user's computer: drop any folders and control characters.
export const fileNameSchema = z
  .string({ error: 'File name is required' })
  .transform((name) => name.split(/[\\/]/).pop().replace(/\p{C}/gu, '').trim())
  .pipe(z.string().min(1, 'File name is required').max(200, 'File name is too long'));

export { idSchema };
