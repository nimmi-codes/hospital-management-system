import { config } from '../config/env.js';

// Today's calendar date (YYYY-MM-DD) at the hospital.
export const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: config.timezone, dateStyle: 'short' }).format(new Date());

export const toMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

export const toTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
