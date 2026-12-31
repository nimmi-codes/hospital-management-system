export const formatMoney = (cents, currency) =>
  new Intl.NumberFormat('en-LK', { style: 'currency', currency }).format(cents / 100);

// Today's date (YYYY-MM-DD) at the hospital, not on this computer.
export const todayIn = (timeZone) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, dateStyle: 'short' }).format(new Date());

// Calendar dates are plain YYYY-MM-DD text, so they are worked out in UTC and
// never shift with the time zone of this computer.
export const addDays = (date, days) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

export const startOfWeek = (date) => addDays(date, -((new Date(date).getUTCDay() + 6) % 7));

export const startOfMonth = (date) => `${date.slice(0, 7)}-01`;

export const addMonths = (date, months) => {
  const [year, month] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + months, 1)).toISOString().slice(0, 10);
};

export const formatDate = (date, options = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(new Date(date));

export const formatRange = ({ normalLow, normalHigh, unit }) => {
  if (normalLow === null) return `Up to ${normalHigh} ${unit}`;
  if (normalHigh === null) return `${normalLow} or more ${unit}`;
  return `${normalLow}–${normalHigh} ${unit}`;
};

export const formatStatus = (status) => capitalise(status.replace('_', ' '));

export const formatDateTime = (value, timeZone) =>
  new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(new Date(value));

export const formatSize = (bytes) =>
  bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export const capitalise = (text) => text[0].toUpperCase() + text.slice(1);
