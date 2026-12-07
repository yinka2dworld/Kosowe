const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function money(value) {
  const amount = Math.round(Number(value) || 0);
  const sign = amount < 0 ? '-' : '';
  return `${sign}₦${Math.abs(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
}

export function compactMoney(value) {
  const amount = Number(value) || 0;
  if (Math.abs(amount) >= 1_000_000) {
    const short = amount / 1_000_000;
    return `₦${short % 1 === 0 ? short.toFixed(0) : short.toFixed(1)}m`;
  }
  if (Math.abs(amount) >= 10_000) return `₦${Math.round(amount / 1_000)}k`;
  return money(amount);
}

function asDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value) {
  const date = asDate(value);
  if (!date) return '—';
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatDateTime(value) {
  const date = asDate(value);
  if (!date) return '—';
  let hours = date.getHours();
  const suffix = hours >= 12 ? 'pm' : 'am';
  hours = hours % 12 || 12;
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${formatDate(date)} · ${hours}:${minutes} ${suffix}`;
}

export function longDate(value) {
  const date = asDate(value);
  if (!date) return '—';
  return `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function isoDate(value = new Date()) {
  const date = asDate(value);
  if (!date) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const formatDateInput = isoDate;

export function gradeFor(total, scale = []) {
  const score = Number(total) || 0;
  const row = (scale || []).find((entry) => score >= entry.min && score <= entry.max);
  return row?.grade || '';
}

export function statusLabel(value) {
  if (!value) return '—';
  return String(value)
    .replace(/_/g, ' ')
    .replace(/^\w/, (character) => character.toUpperCase());
}

export function addDays(value, days) {
  const date = asDate(value) || new Date();
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return isoDate(next);
}

export function fullName(person) {
  if (!person) return '';
  const name =
    person.fullName ||
    [person.firstName, person.middleName, person.lastName].filter(Boolean).join(' ');
  return name || person.name || person.email || '';
}

export function initials(person) {
  const name = fullName(person);
  if (!name) return 'K';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

export function classLabel(klass) {
  if (!klass) return 'No class';
  if (typeof klass === 'string') return klass;
  return klass.name || 'No class';
}

export function termLabel(term) {
  if (!term) return 'No current term';
  return `${term.name}${term.session?.name ? ` · ${term.session.name}` : ''}`;
}

export function percent(value) {
  const number = Math.round(Number(value) || 0);
  return `${number}%`;
}

export function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function plural(count, singular, pluralForm) {
  return `${count} ${count === 1 ? singular : pluralForm || `${singular}s`}`;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
