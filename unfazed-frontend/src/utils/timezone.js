import { formatInTimeZone } from 'date-fns-tz';

export const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
  'Australia/Sydney',
];

export function detectLocalTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

export function formatSlotInTimezone(isoDate, timezone, pattern = 'hh:mm a') {
  try {
    return formatInTimeZone(new Date(isoDate), timezone || 'Asia/Kolkata', pattern);
  } catch {
    return new Date(isoDate).toLocaleTimeString();
  }
}
