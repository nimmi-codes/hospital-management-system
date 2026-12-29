import { z } from 'zod';

// Field rules shared by the request schemas.
export const text = (label, max) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} is too long`);

export const id = (label) => z.string({ error: `Choose ${label}` }).regex(/^[a-f0-9]{24}$/i, `Choose ${label}`);
export const active = z.boolean({ error: 'Active must be true or false' });

export const date = (label) =>
  z.iso.date({ error: `${label} must be a valid date (YYYY-MM-DD)` });

export const update = (shape) =>
  z
    .strictObject(shape)
    .partial()
    .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const phone = z
  .string({ error: 'Phone is required' })
  .trim()
  .regex(/^\+?[0-9 ()-]{7,20}$/, 'Enter a valid phone number')
  .refine((v) => v.replace(/\D/g, '').length >= 7, 'Enter a valid phone number');

// Arrives as text, such as "1500.50", and becomes whole cents.
export const money = (label) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .regex(/^\d{1,9}(\.\d{1,2})?$/, `${label} must be an amount such as 1500 or 1500.50`)
    .transform((value) => {
      const [whole, cents = ''] = value.split('.');
      return Number(whole) * 100 + Number(cents.padEnd(2, '0'));
    });
