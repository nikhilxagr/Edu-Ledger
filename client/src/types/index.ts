/**
 * Student Spend Tracker - Shared Client Type Definitions
 */

export type UserRole = 'super_admin' | 'public_user';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: 'active' | 'suspended';
  lastLoginAt?: string;
}

export type MessBillingMode = 'fixed' | 'per_meal';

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
  date: string;
  billingPeriod: string;
  paymentMethod: PaymentMethod;
  notes?: string;
  receiptUrl?: string;
  createdAt: string;
}

export interface MonthlyBillingSummary {
  billingPeriod: string;
  isPublished: boolean;
  publishedAt?: string;
  hostelAccommodationFee: number;
  hostelMessExpense: number;
  outsideExpense: number;
  totalExpense: number;
  messBillingMode: MessBillingMode;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
  };
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Array<{ field?: string; issue: string }>;
  };
}
