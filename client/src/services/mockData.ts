import {
  User,
  HostelFeeSnapshot,
  HostelFeeSchedule,
  MealRecord,
  OutsideExpense,
  MonthlyBudget,
  AuditLogEntry,
  AppSettings,
  FixedMessFee,
  MessBillingMode,
} from '../types';

export const INITIAL_APP_SETTINGS: AppSettings = {
  defaultHostelFee: 2600,
  currency: 'INR',
  defaultMealRates: {
    breakfast: 50,
    lunch: 70,
    snacks: 25,
    dinner: 70,
  },
  institutionName: 'Ahilya Sadan, Dayal Residency, Lucknow',
  hostelName: 'Ahilya Sadan, Dayal Residency, Lucknow',
  academicTerm: 'Term 2026',
};

export const INITIAL_USERS: User[] = [];

export const INITIAL_HOSTEL_SCHEDULES: HostelFeeSchedule[] = [];

export interface PeriodConfig {
  billingPeriod: string;
  isPublished: boolean;
  publishedAt?: string;
  hostelFeeSnapshot: HostelFeeSnapshot;
  messBillingMode: MessBillingMode;
  fixedMessFee?: FixedMessFee;
}

// Clean starting ledger from December 2026 with ₹0 pre-filled meals/outdoor spending and ₹2,600 baseline hostel fee
export const INITIAL_PERIOD_CONFIGS: Record<string, PeriodConfig> = {
  '2026-12': {
    billingPeriod: '2026-12',
    isPublished: false,
    hostelFeeSnapshot: {
      rate: 2600,
      paymentStatus: 'pending',
      remarks: 'Payable Room · Ahilya Sadan, Dayal Residency, Lucknow (Nikhil Agrahari)',
    },
    messBillingMode: 'per_meal',
    fixedMessFee: {
      amount: 0,
      paymentStatus: 'pending',
    },
  },
};

export const INITIAL_MEAL_RECORDS: MealRecord[] = [];
export const INITIAL_OUTSIDE_EXPENSES: OutsideExpense[] = [];
export const INITIAL_BUDGETS: Record<string, MonthlyBudget> = {};
export const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [];
