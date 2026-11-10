/**
 * Student Spend Tracker - Backend Domain Types
 * All monetary amounts are represented strictly in integer paise (1 INR = 100 Paise).
 */

export type UserRole = 'super_admin' | 'admin' | 'member' | 'public_user';
export type UserStatus = 'active' | 'suspended';

export interface AuthTokenPayload {
  userId: string;
  email: string;
  role: UserRole;
  memberId?: string | null;
  tokenVersion?: number;
  iat?: number;
  exp?: number;
}

export interface SafeUser {
  _id: string;
  displayName: string;
  email: string;
  role: UserRole;
  memberId?: string | null;
  status: UserStatus;
  tokenVersion?: number;
  sessionsRevokedAt?: Date | string;
  lastLoginAt?: Date | string;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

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
  | 'SETTINGS_CHANGE'
  | 'ARCHIVE'
  | 'REACTIVATE'
  | 'VOID'
  | 'CLOSE'
  | 'REOPEN'
  | 'TRANSFER'
  | 'RECLASSIFY';

export type AuditEntityType =
  | 'hostel_fee'
  | 'mess_log'
  | 'outside_expense'
  | 'budget'
  | 'billing_period'
  | 'published_report'
  | 'user'
  | 'setting'
  | 'system'
  | 'student'
  | 'room'
  | 'room_assignment'
  | 'room_fee_plan'
  | 'room_charge'
  | 'room_payment'
  | 'expense_reimbursement'
  | 'hostel_stay'
  | 'deposit'
  | 'clearance'
  | 'payment'
  | 'settlement'
  | 'reminder'
  | 'push_subscription';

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
