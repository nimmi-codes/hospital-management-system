import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true });

export const config = {
  isProduction: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI,
  sessionSecret: process.env.SESSION_SECRET,
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  timezone: process.env.HOSPITAL_TIMEZONE || 'Asia/Colombo',
  currency: process.env.CURRENCY || 'LKR',
};

export function assertServerConfig() {
  if (!config.mongoUri) throw new Error('MONGODB_URI is not set in .env');
  if (!config.sessionSecret || config.sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET in .env must be at least 32 characters long');
  }
  // Throws a RangeError for an unknown time zone.
  new Intl.DateTimeFormat('en', { timeZone: config.timezone });
}
