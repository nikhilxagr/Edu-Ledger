import { randomUUID } from 'node:crypto';

const SAFE_STUDENT_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{1,63}$/;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function isSafeStudentId(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (FORBIDDEN_KEYS.has(value)) return false;
  if (value.includes('.') || value.includes('$') || /\s/.test(value)) return false;
  return SAFE_STUDENT_ID_PATTERN.test(value);
}

export function assertSafeStudentId(value: unknown): string {
  if (!isSafeStudentId(value)) {
    throw new TypeError(
      'Student identifier must be 2-64 lowercase alphanumeric/underscore/hyphen characters and Mongo-key safe.'
    );
  }
  return value;
}

export function generateStudentId(): string {
  return `student_${randomUUID().replace(/-/g, '')}`;
}
