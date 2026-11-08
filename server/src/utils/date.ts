import { UserRole } from '../types/index.js';

export const APP_TIMEZONE = 'Asia/Kolkata';

const LOGICAL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const LOGICAL_MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isValidLogicalDate(value: unknown): value is string {
  if (typeof value !== 'string' || !LOGICAL_DATE_PATTERN.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function isValidLogicalMonth(value: unknown): value is string {
  if (typeof value !== 'string' || !LOGICAL_MONTH_PATTERN.test(value)) {
    return false;
  }
  const year = Number.parseInt(value.slice(0, 4), 10);
  return year >= 2000 && year <= 2100;
}

export function getLogicalDateInTimeZone(
  now: Date = new Date(),
  timeZone: string = APP_TIMEZONE
): string {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new TypeError('now must be a valid Date');
  }

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function getLogicalMonthInTimeZone(
  now: Date = new Date(),
  timeZone: string = APP_TIMEZONE
): string {
  return getLogicalDateInTimeZone(now, timeZone).slice(0, 7);
}

export function getLogicalTimeInTimeZone(
  now: Date = new Date(),
  timeZone: string = APP_TIMEZONE
): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.hour}:${map.minute}`;
}

export function getLogicalHourInTimeZone(
  now: Date = new Date(),
  timeZone: string = APP_TIMEZONE
): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: 'numeric',
    hour12: false,
  }).formatToParts(now);
  const part = parts.find((p) => p.type === 'hour');
  return Number(part?.value ?? 0);
}

export function getIndiaGreeting(
  now: Date = new Date(),
  timeZone: string = APP_TIMEZONE
): string {
  const hour = getLogicalHourInTimeZone(now, timeZone);
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function getPreviousLogicalDate(value: string): string {
  if (!isValidLogicalDate(value)) {
    throw new TypeError('value must be a valid date in YYYY-MM-DD format');
  }
  const d = new Date(`${value}T12:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function getNextLogicalDate(value: string): string {
  if (!isValidLogicalDate(value)) {
    throw new TypeError('value must be a valid date in YYYY-MM-DD format');
  }
  const d = new Date(`${value}T12:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function firstDateOfMonth(month: string): string {
  if (!isValidLogicalMonth(month)) {
    throw new TypeError('month must be formatted as YYYY-MM');
  }
  return `${month}-01`;
}

export function lastDateOfMonth(month: string): string {
  if (!isValidLogicalMonth(month)) {
    throw new TypeError('month must be formatted as YYYY-MM');
  }
  const [y, m] = month.split('-').map((n) => Number.parseInt(n, 10));
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${month}-${String(lastDay).padStart(2, '0')}`;
}

export function getPreviousLogicalMonth(month: string): string {
  if (!isValidLogicalMonth(month)) {
    throw new TypeError('month must be formatted as YYYY-MM');
  }
  const [y, m] = month.split('-').map((n) => Number.parseInt(n, 10));
  const d = new Date(Date.UTC(y, m - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function getPeriodType(
  month: string,
  now: Date = new Date(),
  timeZone: string = APP_TIMEZONE
): 'past' | 'current' | 'future' {
  const currentMonth = getLogicalMonthInTimeZone(now, timeZone);
  if (month < currentMonth) return 'past';
  if (month > currentMonth) return 'future';
  return 'current';
}

/**
 * Authoritative RBAC date edit rule:
 * - super_admin: can edit any past, present, or future date (unless month is settled/locked)
 * - admin & member: can edit Today (Asia/Kolkata) only
 * - public_user / viewer: read-only
 */
export function canEditDate(params: {
  role?: UserRole | string | null;
  targetDate: string;
  now?: Date;
  timeZone?: string;
}): boolean {
  const { role, targetDate, now = new Date(), timeZone = APP_TIMEZONE } = params;
  if (!isValidLogicalDate(targetDate)) {
    throw new TypeError('targetDate must be a valid date in YYYY-MM-DD format');
  }
  if (role === 'super_admin') return true;
  if (role !== 'admin' && role !== 'member') return false;
  return targetDate === getLogicalDateInTimeZone(now, timeZone);
}
