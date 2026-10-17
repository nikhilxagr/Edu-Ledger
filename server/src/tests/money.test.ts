import { describe, it, expect } from 'vitest';
import {
  rupeesToPaise,
  paiseToRupees,
  formatPaiseToINR,
  isValidPaise,
  isValidBillingPeriod,
  isValidDateString,
  paiseToRupeesString,
} from '../utils/money.js';

describe('Financial Precision & Money Utilities', () => {
  describe('rupeesToPaise conversion', () => {
    it('converts integer rupee amounts to exact paise', () => {
      expect(rupeesToPaise(2600)).toBe(260000);
      expect(rupeesToPaise(0)).toBe(0);
      expect(rupeesToPaise(100)).toBe(10000);
      expect(rupeesToPaise(1)).toBe(100);
    });

    it('converts fractional rupee amounts to exact paise without float drift', () => {
      expect(rupeesToPaise(45.50)).toBe(4550);
      expect(rupeesToPaise(45.05)).toBe(4505);
      expect(rupeesToPaise(0.99)).toBe(99);
      expect(rupeesToPaise(0.01)).toBe(1);
      expect(rupeesToPaise(199.99)).toBe(19999);
    });

    it('handles numeric string inputs correctly', () => {
      expect(rupeesToPaise('2600')).toBe(260000);
      expect(rupeesToPaise('45.50')).toBe(4550);
      expect(rupeesToPaise('0.5')).toBe(50);
    });

    it('throws on negative amounts', () => {
      expect(() => rupeesToPaise(-50)).toThrow('Monetary amount cannot be negative');
    });

    it('throws on non-finite / invalid input', () => {
      expect(() => rupeesToPaise('invalid')).toThrow('Invalid numerical amount');
      expect(() => rupeesToPaise(NaN)).toThrow('Invalid numerical amount');
      expect(() => rupeesToPaise(Infinity)).toThrow('Invalid numerical amount');
    });
  });

  describe('paiseToRupees conversion', () => {
    it('converts paise to standard decimal rupees', () => {
      expect(paiseToRupees(260000)).toBe(2600);
      expect(paiseToRupees(4550)).toBe(45.5);
      expect(paiseToRupees(99)).toBe(0.99);
      expect(paiseToRupees(0)).toBe(0);
    });

    it('formats paise as fixed 2-decimal string', () => {
      expect(paiseToRupeesString(260000)).toBe('2600.00');
      expect(paiseToRupeesString(4550)).toBe('45.50');
      expect(paiseToRupeesString(5)).toBe('0.05');
      expect(paiseToRupeesString(0)).toBe('0.00');
    });

    it('throws on negative paise', () => {
      expect(() => paiseToRupees(-100)).toThrow('Paise amount cannot be negative');
    });

    it('throws on non-integer paise', () => {
      expect(() => paiseToRupees(100.5)).toThrow('Paise must be an integer');
    });
  });

  describe('formatPaiseToINR display formatting', () => {
    it('formats standard Indian rupee currency representations', () => {
      const formatted2600 = formatPaiseToINR(260000);
      expect(formatted2600).toContain('2,600');
      expect(formatted2600).toMatch(/₹|Rs/);

      const formattedZero = formatPaiseToINR(0);
      expect(formattedZero).toContain('0.00');
    });
  });

  describe('isValidPaise validation', () => {
    it('returns true for non-negative integers', () => {
      expect(isValidPaise(0)).toBe(true);
      expect(isValidPaise(260000)).toBe(true);
      expect(isValidPaise(1)).toBe(true);
    });

    it('returns false for negative numbers, floats, or non-finite numbers', () => {
      expect(isValidPaise(-1)).toBe(false);
      expect(isValidPaise(45.5)).toBe(false);
      expect(isValidPaise(NaN)).toBe(false);
      expect(isValidPaise(Infinity)).toBe(false);
      expect(isValidPaise('260000' as any)).toBe(false);
    });
  });

  describe('isValidBillingPeriod validation', () => {
    it('accepts valid YYYY-MM periods', () => {
      expect(isValidBillingPeriod('2026-10')).toBe(true);
      expect(isValidBillingPeriod('2026-01')).toBe(true);
      expect(isValidBillingPeriod('2026-12')).toBe(true);
    });

    it('rejects invalid months or improper format', () => {
      expect(isValidBillingPeriod('2026-00')).toBe(false);
      expect(isValidBillingPeriod('2026-13')).toBe(false);
      expect(isValidBillingPeriod('26-10')).toBe(false);
      expect(isValidBillingPeriod('2026/10')).toBe(false);
      expect(isValidBillingPeriod('October 2026')).toBe(false);
      expect(isValidBillingPeriod('')).toBe(false);
    });
  });

  describe('isValidDateString validation', () => {
    it('accepts valid YYYY-MM-DD dates', () => {
      expect(isValidDateString('2026-10-18')).toBe(true);
      expect(isValidDateString('2026-02-28')).toBe(true);
    });

    it('rejects invalid days or formats', () => {
      expect(isValidDateString('2026-10-32')).toBe(false);
      expect(isValidDateString('2026-00-15')).toBe(false);
      expect(isValidDateString('2026/10/18')).toBe(false);
      expect(isValidDateString('invalid')).toBe(false);
    });
  });
});
