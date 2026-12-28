import { z } from 'zod';
import { ROLE_KEYS } from '../config/roles.js';
import { AUDIT_ACTIONS } from '../models/AuditLog.js';

const text = (label) => z.string({ error: `${label} is required` });

export const username = text('Username')
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,30}$/, 'Username must be 3-30 characters: letters, numbers, dot, dash or underscore');

export const newPassword = text('Password')
  .min(8, 'Password must be at least 8 characters')
  .refine((v) => Buffer.byteLength(v) <= 72, 'Password is too long')
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), 'Password must contain a letter and a number');

const fullName = text('Full name').trim().min(1, 'Full name is required').max(100, 'Full name is too long');
const role = z.enum(ROLE_KEYS, { error: 'Choose a valid role' });

export const loginSchema = z.strictObject({
  username: text('Username').trim().toLowerCase().min(1, 'Username is required').max(100, 'Username is too long'),
  password: text('Password').min(1, 'Password is required').max(200, 'Password is too long'),
});

export const createUserSchema = z.strictObject({ username, fullName, role, password: newPassword });

export const updateUserSchema = z
  .strictObject({
    fullName: fullName.optional(),
    role: role.optional(),
    active: z.boolean({ error: 'Active must be true or false' }).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const resetPasswordSchema = z.strictObject({ password: newPassword });

export const changePasswordSchema = z.strictObject({
  currentPassword: text('Current password').min(1, 'Current password is required').max(200),
  newPassword,
});

export const listQuery = {
  q: z.string().trim().max(100, 'Search text is too long').default(''),
  page: z.coerce.number().int().min(1, 'Page must be 1 or more').default(1),
  limit: z.coerce.number().int().min(1).max(100, 'Limit must be 100 or less').default(10),
};

export const userListSchema = z.object(listQuery);
export const auditListSchema = z.object({
  ...listQuery,
  action: z.enum(['', ...AUDIT_ACTIONS], { error: 'Unknown action' }).default(''),
});
export const idSchema = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid ID');
