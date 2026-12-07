import { clsx } from 'clsx';

export function cn(...inputs) {
  return clsx(inputs);
}

const currencyFormatter = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 0,
});

const compactFormatter = new Intl.NumberFormat('en-NG', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

export function formatCurrency(value = 0) {
  return currencyFormatter.format(Number(value) || 0);
}

export function formatNumber(value = 0) {
  return new Intl.NumberFormat('en-NG').format(Number(value) || 0);
}

export function formatCompact(value = 0) {
  return compactFormatter.format(Number(value) || 0);
}

export function formatDate(value, options = {}) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...options,
  }).format(date);
}

export function formatDateShort(value) {
  return formatDate(value, { year: undefined });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-NG', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function formatDateInput(value = new Date()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayLong() {
  return new Intl.DateTimeFormat('en-NG', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
}

export function initials(firstName = '', lastName = '') {
  return `${firstName?.[0] || ''}${lastName?.[0] || ''}`.toUpperCase() || '?';
}

export function fullName(person) {
  if (!person) return '';
  if (typeof person === 'string') return person;
  return (
    person.fullName ||
    [person.firstName, person.middleName, person.lastName].filter(Boolean).join(' ') ||
    person.name ||
    ''
  );
}

export function termLabel(term) {
  if (!term) return 'No active term';
  const sessionName = typeof term.session === 'object' ? term.session?.name : term.sessionName;
  return sessionName ? `${term.name} · ${sessionName}` : term.name;
}

export function percent(value, total) {
  if (!total) return 0;
  return Math.round((Number(value) / Number(total)) * 100);
}

export function gradeForTotal(total, scale = []) {
  const numeric = Number(total) || 0;
  return scale.find((row) => numeric >= row.min && numeric <= row.max) || null;
}

export function statusLabel(status = '') {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

export function pluralize(count, singular, plural = `${singular}s`) {
  return `${formatNumber(count)} ${Number(count) === 1 ? singular : plural}`;
}

export function truncate(value = '', length = 120) {
  return value.length > length ? `${value.slice(0, length).trimEnd()}…` : value;
}

export function downloadCsv(filename, rows) {
  if (!rows?.length) return;
  const headers = Object.keys(rows[0]);
  const escape = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const csv = [
    headers.map(escape).join(','),
    ...rows.map((row) => headers.map((header) => escape(row[header])).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
