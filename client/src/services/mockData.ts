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
    breakfast: 40,
    lunch: 70,
    snacks: 25,
    dinner: 80,
  },
  institutionName: 'Student Living & Hostel Management',
  hostelName: 'Hostel Block',
  academicTerm: 'Term 2026',
};

// Clean initial users: Real users are created via MongoDB Atlas registration and Super Admin seeder
export const INITIAL_USERS: User[] = [];

// Clean initial schedules: Admin can add their own schedules
export const INITIAL_HOSTEL_SCHEDULES: HostelFeeSchedule[] = [];

export interface PeriodConfig {
  billingPeriod: string;
  isPublished: boolean;
  publishedAt?: string;
  hostelFeeSnapshot: HostelFeeSnapshot;
  messBillingMode: MessBillingMode;
  fixedMessFee?: FixedMessFee;
}

// Clean initial periods with 0 expenses and default baseline fee
export const INITIAL_PERIOD_CONFIGS: Record<string, PeriodConfig> = {
  '2026-10': {
    billingPeriod: '2026-10',
    isPublished: false,
    hostelFeeSnapshot: {
      rate: 2600,
      paymentStatus: 'pending',
      remarks: 'Default room accommodation fee (₹2,600)',
    },
    messBillingMode: 'per_meal',
    fixedMessFee: {
      amount: 0,
      paymentStatus: 'pending',
    },
  },
  '2026-11': {
    billingPeriod: '2026-11',
    isPublished: false,
    hostelFeeSnapshot: {
      rate: 2600,
      paymentStatus: 'pending',
      remarks: 'Upcoming term room fee (₹2,600)',
    },
    messBillingMode: 'per_meal',
    fixedMessFee: {
      amount: 0,
      paymentStatus: 'pending',
    },
  },
};

// Clean empty meal records: Admin enters real meals manually
export const INITIAL_MEAL_RECORDS: MealRecord[] = [];

// Clean empty outside expenses: Admin enters real outside expenses manually
export const INITIAL_OUTSIDE_EXPENSES: OutsideExpense[] = [];

// Clean empty budgets: Admin configures real budgets manually
export const INITIAL_BUDGETS: Record<string, MonthlyBudget> = {};

// Clean empty audit logs: Generated dynamically by real admin actions
export const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [];
