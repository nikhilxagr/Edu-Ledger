/**
 * Financial Precision & Domain Validation Utilities
 *
 * MONETARY CONVENTION:
 * -------------------
 * All monetary calculations, ledger entries, and stored database amounts are represented
 * strictly as integer PAISE (1 INR = 100 Paise).
 *
 * Examples:
 *   - ₹2,600.00 (Default monthly hostel fee) = 260000 paise
 *   - ₹45.50 (Evening snacks) = 4550 paise
 *   - ₹0.00 = 0 paise
 *
 * Floating-point arithmetic is strictly forbidden for financial totals and balances.
 *
 * CHARGES vs PAYMENTS vs EXPENSES:
 * --------------------------------
 * - A CHARGE is an assessed liability (e.g., HostelFeeRecord assessed for October: 260000 paise).
 * - An EXPENSE represents consumption or incurrence of living costs in a given cycle.
 * - A PAYMENT is a settlement transaction for an existing charge.
 * - RULE: A payment settles a charge and MUST NOT be recorded as an additional expense
 *   to prevent duplicate liabilities.
 * - RULE: If Fixed Monthly Mess Mode is active, meal attendance logs are attendance records only
 *   and must NOT add additional charges on top of the fixed fee.
 */

export const DEFAULT_HOSTEL_FEE_PAISE = 260000; // ₹2,600 in integer paise

export const DEFAULT_MEAL_RATES_PAISE = {
  breakfast: 5000, // ₹50 (₹25 when shared between 2)
  lunch: 7000,     // ₹70
  snacks: 2500,    // ₹25
  dinner: 7000,    // ₹70 (₹35 for 2-share, ~₹46.67 for 3-share on 2 plates)
} as const;

export const OUTSIDE_CATEGORIES = [
  'restaurants',
  'street_food',
  'online_order',
  'snacks',
  'groceries',
  'beverages',
  'other',
] as const;

export const MEAL_TYPES = ['breakfast', 'lunch', 'snacks', 'dinner'] as const;
export const MESS_MODES = ['fixed', 'per_meal'] as const;
export const PAYMENT_METHODS = ['cash', 'upi', 'debit_card', 'credit_card', 'net_banking'] as const;
export const CHARGE_STATUSES = ['pending', 'paid', 'waived'] as const;

/**
 * Converts a floating-point or integer Rupee amount (or numeric string) to exact integer Paise.
 * Uses half-up rounding to eliminate IEEE 754 precision artifacts.
 */
export const rupeesToPaise = (rupees: number | string): number => {
  const numericVal = typeof rupees === 'string' ? parseFloat(rupees) : rupees;

  if (typeof numericVal !== 'number' || isNaN(numericVal) || !isFinite(numericVal)) {
    throw new TypeError('Invalid numerical amount');
  }

  if (numericVal < 0) {
    throw new RangeError('Monetary amount cannot be negative');
  }

  return Math.round((numericVal + Number.EPSILON) * 100);
};

/**
 * Converts integer Paise to Rupees (for UI display/API response convenience).
 */
export const paiseToRupees = (paise: number): number => {
  if (typeof paise !== 'number' || isNaN(paise) || !isFinite(paise)) {
    throw new TypeError('Invalid numerical amount');
  }

  if (paise < 0) {
    throw new RangeError('Paise amount cannot be negative');
  }

  if (!Number.isInteger(paise)) {
    throw new TypeError('Paise must be an integer');
  }

  return paise / 100;
};

/**
 * Converts integer Paise to a fixed 2-decimal string representation (e.g., 260000 -> "2600.00").
 */
export const paiseToRupeesString = (paise: number): string => {
  return (paiseToRupees(paise)).toFixed(2);
};

/**
 * Formats integer Paise into a human-readable INR currency string using the Indian numbering system.
 * Example: 260000 -> "₹2,600.00"
 */
export const formatPaiseToINR = (paise: number, showDecimals: boolean = true): string => {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rupees);
};

/**
 * Validates that an amount represents a valid integer Paise value.
 */
export const isValidPaise = (amount: unknown): amount is number => {
  return (
    typeof amount === 'number' &&
    Number.isInteger(amount) &&
    amount >= 0 &&
    Number.isSafeInteger(amount)
  );
};

/**
 * Validates standard billing period format (YYYY-MM with month 01-12).
 * Example: "2026-10" -> true, "2026-13" -> false
 */
export const isValidBillingPeriod = (period: string): boolean => {
  if (typeof period !== 'string') return false;
  const match = period.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  if (!match) return false;
  const year = parseInt(match[1], 10);
  return year >= 2000 && year <= 2100;
};

/**
 * Validates standard date string format (YYYY-MM-DD).
 */
export const isValidDateString = (dateStr: string): boolean => {
  if (typeof dateStr !== 'string') return false;
  const match = dateStr.match(/^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
  if (!match) return false;
  const d = new Date(dateStr);
  return !isNaN(d.getTime()) && dateStr === d.toISOString().slice(0, 10);
};
