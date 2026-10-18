/**
 * Student Spend Tracker - Core Domain Types
 */

export type UserRole = 'super_admin' | 'public_user';
export type UserStatus = 'active' | 'suspended';

export interface User {
  id: string;
  email: string;
  fullName: string;
  displayName?: string;
  role: UserRole;
  status: UserStatus;
  lastLoginAt?: string;
  createdAt: string;
}

export type HostelPaymentStatus = 'paid' | 'pending' | 'waived';

export interface HostelFeeSnapshot {
  rate: number; // Baseline rate, e.g., 2600
  paymentStatus: HostelPaymentStatus;
  paidDate?: string;
  receiptNumber?: string;
  remarks?: string;
}

export interface HostelFeeSchedule {
  id: string;
  billingPeriod: string; // "YYYY-MM"
  monthlyRate: number; // e.g. 2600
  effectiveFrom: string;
  effectiveTo?: string;
  notes?: string;
  createdAt: string;
}

export type MessBillingMode = 'fixed' | 'per_meal';

export interface FixedMessFee {
  amount: number;
  paymentStatus: HostelPaymentStatus;
  paidDate?: string;
  remarks?: string;
}

export type MealType = 'breakfast' | 'lunch' | 'snacks' | 'dinner';

export interface MealRecord {
  id: string;
  billingPeriod: string; // "YYYY-MM"
  date: string; // "YYYY-MM-DD"
  mealType: MealType;
  rate: number;
  attended: boolean;
  cost: number;
  notes?: string;
}

export type OutsideExpenseCategory =
  | 'restaurants'
  | 'street_food'
  | 'online_order'
  | 'snacks'
  | 'groceries'
  | 'beverages'
  | 'other';

export type PaymentMethod = 'cash' | 'upi' | 'debit_card' | 'credit_card' | 'net_banking';

export interface OutsideExpense {
  id: string;
  title: string;
  amount: number;
  category: OutsideExpenseCategory;
  date: string; // "YYYY-MM-DD"
  billingPeriod: string; // "YYYY-MM"
  paymentMethod: PaymentMethod;
  notes?: string;
  receiptUrl?: string;
  createdAt: string;
}

export interface CategoryBudgets {
  hostelAccommodation?: number;
  hostelMess?: number;
  restaurants?: number;
  street_food?: number;
  online_order?: number;
  snacks?: number;
  groceries?: number;
  beverages?: number;
  other?: number;
}

export interface MonthlyBudget {
  id: string;
  billingPeriod: string; // "YYYY-MM"
  totalBudget: number;
  categoryBudgets: CategoryBudgets;
  notes?: string;
  createdAt: string;
}

export interface MonthlyBillingSummary {
  billingPeriod: string; // "YYYY-MM"
  isPublished: boolean;
  publishedAt?: string;
  hostelAccommodationFee: number; // e.g., 2600
  hostelFeeStatus: HostelPaymentStatus;
  messBillingMode: MessBillingMode;
  totalMessExpense: number;
  totalOutsideExpense: number;
  totalExpense: number;
  totalBudget: number;
  remainingBudget: number;
  budgetUtilizationPct: number;
}

export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'PUBLISH'
  | 'UNPUBLISH'
  | 'LOGIN'
  | 'SETTINGS_CHANGE';

export type AuditEntityType =
  | 'hostel_fee'
  | 'mess_log'
  | 'outside_expense'
  | 'budget'
  | 'billing_period'
  | 'user'
  | 'setting';

export interface AuditLogEntry {
  id: string;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string;
  performedByName: string;
  performedByRole: UserRole;
  details: string;
  timestamp: string;
  ipAddress?: string;
}

export interface AppSettings {
  defaultHostelFee: number; // 2600
  currency: string; // "INR"
  defaultMealRates: {
    breakfast: number;
    lunch: number;
    snacks: number;
    dinner: number;
  };
  institutionName: string;
  hostelName: string;
  academicTerm: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}
