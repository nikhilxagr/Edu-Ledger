/**
 * Student Spend Tracker - Backend Domain Types
 * All monetary amounts are represented strictly in integer paise (1 INR = 100 Paise).
 */

export type UserRole = 'super_admin' | 'public_user';
export type UserStatus = 'active' | 'suspended';

export type HostelChargeStatus = 'pending' | 'paid' | 'waived';
export type MessBillingMode = 'fixed' | 'per_meal';
export type MealType = 'breakfast' | 'lunch' | 'snacks' | 'dinner';

export type OutsideExpenseCategory =
  | 'restaurants'
  | 'street_food'
  | 'online_order'
  | 'snacks'
  | 'groceries'
  | 'beverages'
  | 'other';

export type PaymentMethod =
  | 'cash'
  | 'upi'
  | 'debit_card'
  | 'credit_card'
  | 'net_banking';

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
  | 'setting'
  | 'system';

export interface CategoryBudgetsPaise {
  hostelAccommodationPaise?: number;
  hostelMessPaise?: number;
  restaurantsPaise?: number;
  streetFoodPaise?: number;
  onlineOrderPaise?: number;
  snacksPaise?: number;
  groceriesPaise?: number;
  beveragesPaise?: number;
  otherPaise?: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  meta?: Record<string, unknown>;
  error?: {
    code: string;
    message: string;
    details?: Array<{ field?: string; issue: string }>;
  };
}
