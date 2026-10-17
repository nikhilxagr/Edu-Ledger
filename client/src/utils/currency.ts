/**
 * Student Spend Tracker - Currency Utilities
 * Formats all monetary figures strictly in INR (₹) using Indian numbering format.
 */

export const formatINR = (amount: number, showDecimals: boolean = false): string => {
  if (isNaN(amount)) return '₹0';
  
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount);
};

export const parseINR = (value: string): number => {
  const sanitized = value.replace(/[^0-9.-]+/g, '');
  const parsed = parseFloat(sanitized);
  return isNaN(parsed) ? 0 : Math.round((parsed + Number.EPSILON) * 100) / 100;
};
