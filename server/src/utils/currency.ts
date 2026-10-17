/**
 * Server-Side Currency & Numeric Integrity Utility
 * Formats in INR and performs half-up decimal rounding to prevent floating-point discrepancies.
 */

export const roundINR = (amount: number): number => {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
};

export const formatINR = (amount: number, showDecimals: boolean = false): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount);
};
