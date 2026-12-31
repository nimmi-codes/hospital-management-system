import { z } from 'zod';
import { LAB_STATUSES } from '../models/LabRequest.js';
import { active, id, money, text, update } from './fields.js';
import { idSchema, listQuery } from './schemas.js';

// Arrives as text, such as "5.6", because an empty box must not count as 0.
const decimal = (label) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .regex(/^-?\d{1,9}(\.\d{1,4})?$/, `${label} must be a number such as 5.6`)
    .transform(Number);
// Empty text leaves that end of the range open.
const limit = (label) => z.union([z.literal('').transform(() => null), decimal(label)], { error: `${label} must be a number such as 5.6` });

// Lab tests
const testFields = {
  name: text('Name', 100),
  sampleType: text('Sample type', 50),
  unit: text('Unit', 30),
  normalLow: limit('Lowest normal value'),
  normalHigh: limit('Highest normal value'),
  price: money('Price'),
};
export const createLabTestSchema = z.strictObject({
  ...testFields,
  normalLow: testFields.normalLow.default(null),
  normalHigh: testFields.normalHigh.default(null),
});
export const updateLabTestSchema = update({ ...testFields, active });
export const labTestListSchema = z.object({
  ...listQuery,
  activeOnly: z.enum(['', 'true', 'false']).default(''),
});

// Requests
export const requestTestsSchema = z.strictObject({
  patientId: id('a patient'),
  testIds: z
    .array(id('a test'), { error: 'Choose at least one test' })
    .min(1, 'Choose at least one test')
    .max(30, 'Too many tests')
    .refine((ids) => new Set(ids).size === ids.length, 'Each test can be chosen only once'),
});
export const labRequestListSchema = z.object({
  ...listQuery,
  status: z.enum(['', ...LAB_STATUSES], { error: 'Unknown status' }).default(''),
});

// Results
const resultFields = {
  value: decimal('Value'),
  remarks: z.string({ error: 'Remarks must be text' }).trim().max(1000, 'Remarks are too long').default(''),
};
export const resultSchema = z.strictObject(resultFields);
// `version` is the version of the result being corrected.
export const correctionSchema = z.strictObject({
  ...resultFields,
  reason: text('Reason', 300),
  version: z.number().int().min(1),
});
export const labResultListSchema = z.object({
  patientId: id('a patient'),
  page: listQuery.page,
  limit: listQuery.limit,
});

export { idSchema };
