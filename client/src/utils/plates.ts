/**
 * Shared client-side money, 6-unit plate fractional sharing, and Asia/Kolkata logical date helpers.
 */

export const UNITS_PER_PLATE = 6;
export const MAX_PHYSICAL_PLATES = 4;
export const MAX_UNITS = MAX_PHYSICAL_PLATES * UNITS_PER_PLATE;

export const ALLOWED_PLATE_UNITS = new Set<number>([
  0, 2, 3, 4, 6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 21, 22, 24,
]);

export const PLATE_UNIT_STEPS: Array<{ units: number; label: string }> = [
  { units: 0, label: '0' },
  { units: 2, label: '1/3' },
  { units: 3, label: '1/2' },
  { units: 4, label: '2/3' },
  { units: 6, label: '1' },
  { units: 8, label: '1 1/3' },
  { units: 9, label: '1 1/2' },
  { units: 10, label: '1 2/3' },
  { units: 12, label: '2' },
  { units: 15, label: '2 1/2' },
  { units: 18, label: '3' },
  { units: 24, label: '4' },
];

export function formatPlateUnits(units: number): string {
  if (!Number.isFinite(units) || units <= 0) return '0';
  const whole = Math.floor(units / UNITS_PER_PLATE);
  const rem = units % UNITS_PER_PLATE;
  const fracMap: Record<number, string> = {
    2: '1/3',
    3: '1/2',
    4: '2/3',
  };
  const frac = rem === 0 ? '' : fracMap[rem] ?? `${rem}/6`;
  if (whole === 0) return frac || '0';
  return frac ? `${whole} ${frac}` : String(whole);
}

export function formatPaise(paise: number, showDecimals: boolean = true): string {
  const safe = Number.isFinite(paise) ? paise : 0;
  const rupees = safe / 100;
  const hasFraction = safe % 100 !== 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals && hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function paiseToRupeeInput(paise: number): string {
  const safe = Number.isFinite(paise) ? paise : 0;
  return (safe / 100).toFixed(safe % 100 === 0 ? 0 : 2);
}

export function rupeeInputToPaise(input: string | number): number {
  const num = typeof input === 'number' ? input : parseFloat(String(input || '').trim());
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

export function getTodayIST(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function getCurrentMonthIST(): string {
  return getTodayIST().slice(0, 7);
}

export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function createIdempotencyKey(prefix: string = 'idemp'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}
