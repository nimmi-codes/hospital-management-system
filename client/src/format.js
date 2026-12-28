export const formatMoney = (cents, currency) =>
  new Intl.NumberFormat('en-LK', { style: 'currency', currency }).format(cents / 100);

// Today's date (YYYY-MM-DD) at the hospital, not on this computer.
export const todayIn = (timeZone) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, dateStyle: 'short' }).format(new Date());

export const formatDateTime = (value, timeZone) =>
  new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(new Date(value));

export const formatSize = (bytes) =>
  bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export const capitalise = (text) => text[0].toUpperCase() + text.slice(1);
