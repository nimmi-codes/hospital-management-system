import { z } from 'zod';
import { PRESCRIPTION_STATUSES } from '../models/Prescription.js';
import { today } from '../utils/time.js';
import { date, id, text } from './fields.js';
import { idSchema, listQuery } from './schemas.js';

export const receiveSchema = z.strictObject({
  medicineId: id('a medicine'),
  batchNumber: text('Batch number', 50),
  quantity: z
    .number({ error: 'Quantity is required' })
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(1_000_000, 'Quantity is too large'),
  expiryDate: date('Expiry date').refine((v) => v >= today(), 'This batch has already expired'),
  receivedOn: date('Received date').refine((v) => v <= today(), 'Received date cannot be in the future'),
});

export const adjustSchema = z.strictObject({
  // Positive adds stock, negative removes it.
  change: z
    .number({ error: 'Change is required' })
    .int('Change must be a whole number')
    .min(-1_000_000, 'Change is too large')
    .max(1_000_000, 'Change is too large')
    .refine((v) => v !== 0, 'Change cannot be 0'),
  reason: text('Reason', 300),
});

export const batchListSchema = z.object({
  ...listQuery,
  expiry: z.enum(['', 'expired', 'expiring'], { error: 'Unknown filter' }).default(''),
});
export const lowStockSchema = z.object({ page: listQuery.page, limit: listQuery.limit });
export const movementListSchema = z.object(listQuery);

export const prescriptionListSchema = z.object({
  ...listQuery,
  status: z.enum(['', ...PRESCRIPTION_STATUSES], { error: 'Unknown status' }).default(''),
});
export const dispenseSchema = z.strictObject({
  // The revision shown on the pharmacist's screen.
  revision: z.number({ error: 'Open the prescription again' }).int().min(0),
  allowPartial: z.boolean({ error: 'Allow partial must be true or false' }).default(false),
});

export { idSchema };
