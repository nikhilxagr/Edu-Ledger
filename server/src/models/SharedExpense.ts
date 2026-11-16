import mongoose, { Schema, Document, Model } from 'mongoose';
import { isValidLogicalDate, isValidLogicalMonth } from '../utils/date.js';
import { isValidPaise } from '../utils/money.js';
import { isSafeStudentId } from '../utils/studentId.js';

export const SHARED_EXPENSE_CATEGORIES = [
  'groceries',
  'snacks',
  'outside_food',
  'household_supplies',
  'utilities',
  'other',
] as const;

export type SharedExpenseCategory = (typeof SHARED_EXPENSE_CATEGORIES)[number];
export type SplitType = 'equal' | 'personal' | 'custom';

export interface IExpenseAllocation {
  memberId: string;
  amountPaise: number;
}

export interface IExpenseCorrectionSnapshot {
  correctionId: string;
  correctedAt: Date;
  correctedByRole: string;
  reason: string;
  previousSnapshot: Record<string, unknown>;
  newSnapshot: Record<string, unknown>;
}

export interface ISharedExpense extends Document {
  expenseId: string;
  date: string;
  billingPeriod: string;
  title: string;
  category: SharedExpenseCategory;
  description: string;
  amountPaise: number;
  paidByMemberId: string;
  splitType: SplitType;
  allocations: IExpenseAllocation[];
  status: 'recorded' | 'voided';
  idempotencyKey: string | null;
  revision: number;
  corrections: IExpenseCorrectionSnapshot[];
  recordedByRole: string;
  voidedAt: Date | null;
  voidedByRole: string | null;
  voidReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const ExpenseAllocationSchema = new Schema<IExpenseAllocation>(
  {
    memberId: {
      type: String,
      required: true,
      validate: { validator: isSafeStudentId, message: 'Invalid studentId' },
    },
    amountPaise: {
      type: Number,
      required: true,
      validate: { validator: (v: number) => isValidPaise(v) && v > 0, message: 'Must be positive paise' },
    },
  },
  { _id: false }
);

const SharedExpenseSchema = new Schema<ISharedExpense>(
  {
    expenseId: { type: String, required: true, unique: true, index: true },
    date: {
      type: String,
      required: true,
      index: true,
      validate: { validator: isValidLogicalDate, message: 'Invalid YYYY-MM-DD' },
    },
    billingPeriod: {
      type: String,
      required: true,
      index: true,
      validate: { validator: isValidLogicalMonth, message: 'Invalid YYYY-MM' },
    },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, enum: SHARED_EXPENSE_CATEGORIES, required: true, index: true },
    description: { type: String, default: '', trim: true, maxlength: 500 },
    amountPaise: {
      type: Number,
      required: true,
      validate: { validator: (v: number) => isValidPaise(v) && v > 0, message: 'Must be positive paise' },
    },
    paidByMemberId: {
      type: String,
      required: true,
      index: true,
      validate: { validator: isSafeStudentId, message: 'Invalid studentId' },
    },
    splitType: { type: String, enum: ['equal', 'personal', 'custom'], required: true },
    allocations: { type: [ExpenseAllocationSchema], required: true },
    status: { type: String, enum: ['recorded', 'voided'], default: 'recorded', index: true },
    idempotencyKey: { type: String, default: null },
    revision: { type: Number, default: 0, min: 0 },
    corrections: { type: Schema.Types.Mixed, default: () => [] },
    recordedByRole: { type: String, required: true },
    voidedAt: { type: Date, default: null },
    voidedByRole: { type: String, default: null },
    voidReason: { type: String, default: null, trim: true, maxlength: 300 },
  },
  { collection: 'expenses', timestamps: true }
);

SharedExpenseSchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const SharedExpense: Model<ISharedExpense> =
  mongoose.models.SharedExpense ||
  mongoose.model<ISharedExpense>('SharedExpense', SharedExpenseSchema);

export interface IExpenseReimbursement extends Document {
  reimbursementId: string;
  expenseId: string;
  billingPeriod: string;
  fromMemberId: string;
  toMemberId: string;
  amountPaise: number;
  method: 'upi' | 'cash' | 'bank_transfer' | 'other';
  reference: string | null;
  idempotencyKey: string;
  status: 'recorded' | 'voided';
  recordedAt: Date;
  recordedByRole: string;
  voidedAt: Date | null;
  voidedByRole: string | null;
  voidReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const ExpenseReimbursementSchema = new Schema<IExpenseReimbursement>(
  {
    reimbursementId: { type: String, required: true, unique: true },
    expenseId: { type: String, required: true, index: true },
    billingPeriod: { type: String, required: true, index: true },
    fromMemberId: {
      type: String,
      required: true,
      validate: { validator: isSafeStudentId, message: 'Invalid fromMemberId' },
    },
    toMemberId: {
      type: String,
      required: true,
      validate: { validator: isSafeStudentId, message: 'Invalid toMemberId' },
    },
    amountPaise: {
      type: Number,
      required: true,
      validate: { validator: (v: number) => isValidPaise(v) && v > 0, message: 'Must be positive paise' },
    },
    method: { type: String, enum: ['upi', 'cash', 'bank_transfer', 'other'], default: 'upi' },
    reference: { type: String, default: null, trim: true, maxlength: 120 },
    idempotencyKey: { type: String, required: true, unique: true },
    status: { type: String, enum: ['recorded', 'voided'], default: 'recorded', index: true },
    recordedAt: { type: Date, required: true, default: Date.now },
    recordedByRole: { type: String, required: true },
    voidedAt: { type: Date, default: null },
    voidedByRole: { type: String, default: null },
    voidReason: { type: String, default: null, trim: true, maxlength: 300 },
  },
  { collection: 'expense_reimbursements', timestamps: true }
);

export const ExpenseReimbursement: Model<IExpenseReimbursement> =
  mongoose.models.ExpenseReimbursement ||
  mongoose.model<IExpenseReimbursement>('ExpenseReimbursement', ExpenseReimbursementSchema);
