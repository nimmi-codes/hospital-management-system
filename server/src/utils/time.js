import { config } from '../config/env.js';

// Today's calendar date (YYYY-MM-DD) at the hospital.
export const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: config.timezone, dateStyle: 'short' }).format(new Date());

// Minutes since midnight at the hospital.
export const minuteNow = () =>
  toMinutes(
    new Intl.DateTimeFormat('en-GB', { timeZone: config.timezone, hour: '2-digit', minute: '2-digit' }).format(new Date()),
  );

// Days from one calendar date to another.
export const daysBetween = (from, to) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

export const addDays = (date, days) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

export const toMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

export const toTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
