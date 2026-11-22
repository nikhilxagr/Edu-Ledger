import { describe, expect, it } from 'vitest';
import {
  ALLOWED_PLATE_UNITS,
  addMonths,
  createIdempotencyKey,
  formatPaise,
  formatPlateUnits,
  rupeeInputToPaise,
} from '../utils/plates';

describe('Client Plate Allocation & Money Utilities', () => {
  it('formats 6-unit fractional plate counts accurately', () => {
    expect(formatPlateUnits(0)).toBe('0');
    expect(formatPlateUnits(2)).toBe('1/3');
    expect(formatPlateUnits(3)).toBe('1/2');
    expect(formatPlateUnits(4)).toBe('2/3');
    expect(formatPlateUnits(6)).toBe('1');
    expect(formatPlateUnits(9)).toBe('1 1/2');
    expect(formatPlateUnits(24)).toBe('4');
  });

  it('whitelists valid discrete 6-unit allocations up to 4 plates (24 units)', () => {
    expect(ALLOWED_PLATE_UNITS.has(3)).toBe(true);
    expect(ALLOWED_PLATE_UNITS.has(24)).toBe(true);
    expect(ALLOWED_PLATE_UNITS.has(1)).toBe(false);
    expect(ALLOWED_PLATE_UNITS.has(25)).toBe(false);
  });

  it('converts rupee strings cleanly into integer paise and formats back in INR', () => {
    expect(rupeeInputToPaise('2600')).toBe(260000);
    expect(rupeeInputToPaise('40.50')).toBe(4050);
    expect(formatPaise(260000)).toContain('2,600');
    expect(formatPaise(4050)).toContain('40.50');
  });

  it('advances billing months accurately across year boundaries', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(createIdempotencyKey('test')).toMatch(/^test_/);
  });
});
