/**
 * Student Spend Tracker - Core Domain Types
 */

export type UserRole = 'super_admin' | 'admin' | 'member' | 'public_user';
export type UserStatus = 'active' | 'suspended';

export interface User {
  id: string;
  email: string;
  fullName: string;
  displayName?: string;
  role: UserRole;
  status: UserStatus;
  memberId?: string | null;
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

// ==========================================
// MealKhata v3.0 Multi-Student & Triple-Ledger Types
// ==========================================

export interface StudentRecord {
  studentId: string;
  displayName: string;
  joinedOn: string;
  archivedOn: string | null;
  status: 'active' | 'archived';
  rosterOrder: number;
  notes?: string;
  revision: number;
}

export type MealParticipationStatus = 'not_set' | 'taking' | 'skip';

export interface MealSlotCostView {
  pricePaise: number;
  baseTotalPaise: number;
  totalPlates: number;
  totalUnits: number;
  memberUnits: Record<string, number>;
  memberAmountsPaise: Record<string, number>;
}

export interface MealSlotView {
  mealType: MealType;
  statuses: Record<string, MealParticipationStatus>;
  customAllocation: {
    mode: 'shared' | 'individual';
    totalPlates: number;
    memberUnits: Record<string, number>;
  } | null;
  effectiveAllocation: {
    mode: 'shared' | 'individual';
    totalPlates: number;
    memberUnits: Record<string, number>;
  };
  pricePaise: number;
  defaultPricePaise: number;
  priceOverride: {
    pricePaise: number;
    reason?: string | null;
    updatedAt?: string;
  } | null;
  cost: MealSlotCostView;
}

export interface MealDayView {
  date: string;
  billingPeriod: string;
  today: string;
  isMonthClosed: boolean;
  revision: number;
  participantOrder: string[];
  participantNames: Record<string, string>;
  meals: Record<MealType, MealSlotView>;
  dayTotalCostPaise: number;
  permissions: {
    canEdit: boolean;
    canConfigureAllocation: boolean;
    canConfigurePrice: boolean;
    editableMemberIds: string[];
  };
}

export interface RoomRecord {
  roomId: string;
  roomNumber: string;
  floor: string;
  capacity: number;
  baseMonthlyFeePaise: number;
  status: 'active' | 'maintenance' | 'retired';
  notes?: string;
}

export interface RoomChargeView {
  chargeId: string;
  memberId: string;
  memberName?: string;
  roomId: string;
  roomNumber: string;
  month: string;
  baseAmountPaise: number;
  adjustmentTotalPaise: number;
  netAmountPaise: number;
  paidAmountPaise: number;
  remainingAmountPaise: number;
  overpaidAmountPaise: number;
  dueDate: string;
  status: 'issued' | 'cancelled';
  paymentStatus: 'unpaid' | 'partial' | 'paid' | 'overpaid' | 'cancelled';
}

export interface SharedExpenseAllocation {
  memberId: string;
  memberName?: string;
  amountPaise: number;
}

export interface SharedExpenseView {
  expenseId: string;
  date: string;
  billingPeriod: string;
  category: string;
  description: string;
  totalAmountPaise: number;
  paidByMemberId: string;
  paidByName?: string;
  splitType: 'equal' | 'personal' | 'custom';
  allocations: SharedExpenseAllocation[];
  status: 'recorded' | 'voided';
  createdAt: string;
}

export interface HostelStayView {
  stayId: string;
  memberId: string;
  joinedOn: string;
  expectedLeaveOn: string | null;
  actualLeftOn: string | null;
  status: 'ACTIVE' | 'CHECKOUT_REQUESTED' | 'CHECKOUT_PENDING' | 'CHECKED_OUT' | 'CANCELLED';
  initialRoomId: string;
  currentRoomId: string | null;
  revision: number;
  auditTrail: Array<{ event: string; timestamp: string; actorRole: string; note: string | null }>;
}

export interface SystemSettingsView {
  key: 'singleton';
  financialStartDate: string | null;
  institutionName: string;
  hostelName: string;
  academicTerm: string;
  defaultHostelFeePaise: number;
  defaultMealRatesPaise: Record<MealType, number>;
  revision: number;
}
