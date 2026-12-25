const DAY_MS = 24 * 60 * 60 * 1000;

/** All school-day calculations use the school's default Nigerian timezone. */
export const SCHOOL_TIMEZONE = 'Africa/Lagos';

export function addDays(date, days) {
  return new Date(new Date(date).getTime() + days * DAY_MS);
}

export function daysBetween(from, to) {
  return Math.ceil((new Date(to).getTime() - new Date(from).getTime()) / DAY_MS);
}

const formatterCache = new Map();

function partsFormatter(timeZone) {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

/** Calendar and clock parts for an instant in the given timezone. */
export function datePartsInTimeZone(date = new Date(), timeZone = SCHOOL_TIMEZONE) {
  const parts = {};
  for (const part of partsFormatter(timeZone).formatToParts(new Date(date))) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour,
    minute: parts.minute,
    second: parts.second,
  };
}

/** UTC instant corresponding to local midnight for a calendar date. */
function zonedMidnight(year, month, day, timeZone) {
  const desired = Date.UTC(year, month - 1, day, 0, 0, 0);
  let guess = new Date(desired);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = datePartsInTimeZone(guess, timeZone);
    const observed = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second
    );
    const diff = desired - observed;
    if (diff === 0) break;
    guess = new Date(guess.getTime() + diff);
  }
  return guess;
}

export function startOfDay(date = new Date(), timeZone = SCHOOL_TIMEZONE) {
  const parts = datePartsInTimeZone(date, timeZone);
  return zonedMidnight(parts.year, parts.month, parts.day, timeZone);
}

export function endOfDay(date = new Date(), timeZone = SCHOOL_TIMEZONE) {
  return new Date(startOfDay(date, timeZone).getTime() + DAY_MS - 1);
}

/** Start of a day offset from the school-local calendar day of `date`. */
export function schoolDay(date, dayOffset = 0, timeZone = SCHOOL_TIMEZONE) {
  const parts = datePartsInTimeZone(date, timeZone);
  const calendar = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + dayOffset));
  return zonedMidnight(
    calendar.getUTCFullYear(),
    calendar.getUTCMonth() + 1,
    calendar.getUTCDate(),
    timeZone
  );
}

export function dateKey(date = new Date(), timeZone = SCHOOL_TIMEZONE) {
  const parts = datePartsInTimeZone(date, timeZone);
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(
    2,
    '0'
  )}`;
}

export function formatDateInTimeZone(
  date,
  options = {},
  timeZone = SCHOOL_TIMEZONE,
  locale = 'en-NG'
) {
  return new Intl.DateTimeFormat(locale, { timeZone, ...options }).format(new Date(date));
}

export function parseDate(value, label = 'date') {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid ${label}.`);
  }
  return date;
}
