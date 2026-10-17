import { describe, it, expect } from 'vitest';
import { formatINR, parseINR } from '../utils/currency';

describe('Currency Utility (Indian Rupee - en-IN)', () => {
  it('formats baseline hostel fee ₹2,600 with Rupee symbol and Indian numbering', () => {
    const formatted = formatINR(2600);
    // en-IN format includes Rupee symbol ₹ and comma at thousand
    expect(formatted).toContain('2,600');
    expect(formatted).toMatch(/₹/);
  });

  it('formats large student expenditures with Indian numbering system (e.g. ₹1,50,000)', () => {
    const formatted = formatINR(150000);
    expect(formatted).toContain('1,50,000');
  });

  it('handles optional decimal formatting', () => {
    const formatted = formatINR(35.5, true);
    expect(formatted).toContain('35.50');
  });

  it('parses formatted INR currency strings back into clean numbers', () => {
    expect(parseINR('₹2,600')).toBe(2600);
    expect(parseINR('₹1,50,000.50')).toBe(150000.5);
  });
});
