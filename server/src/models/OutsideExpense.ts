import mongoose, { Schema, Document, Model } from 'mongoose';
import { OutsideExpenseCategory, PaymentMethod } from '../types/index.js';
import {
  isValidBillingPeriod,
  isValidDateString,
  isValidPaise,
  OUTSIDE_CATEGORIES,
  PAYMENT_METHODS,
} from '../utils/money.js';

export interface IOutsideExpense extends Document {
  title: string;
  amountPaise: number; // Integer paise
  category: OutsideExpenseCategory;
  date: string; // "YYYY-MM-DD"
  transactionDate?: string; // Alias for date
  billingPeriod: string; // "YYYY-MM"
  paymentMethod: PaymentMethod;
  notes?: string;
  receiptReference?: string;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const OutsideExpenseSchema = new Schema<IOutsideExpense>(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [2, 'Title must be at least 2 characters'],
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    amountPaise: {
      type: Number,
      required: [true, 'Amount in paise is required'],
      validate: {
        validator: (val: number) => isValidPaise(val) && val > 0,
        message: 'Amount must be a positive integer represented in paise',
      },
    },
    category: {
      type: String,
      enum: {
        values: OUTSIDE_CATEGORIES,
        message: 'Invalid expense category',
      },
      required: [true, 'Category is required'],
      index: true,
    },
    date: {
      type: String,
      alias: 'transactionDate',
      required: [true, 'Date is required'],
      validate: {
        validator: isValidDateString,
        message: 'Date must be formatted as YYYY-MM-DD with a valid calendar date',
      },
      index: true,
    },
    billingPeriod: {
      type: String,
      required: [true, 'Billing period is required'],
      validate: {
        validator: isValidBillingPeriod,
        message: 'Billing period must be formatted as YYYY-MM with a valid calendar month',
      },
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: {
        values: PAYMENT_METHODS,
        message: 'Invalid payment method',
      },
      required: [true, 'Payment method is required'],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
    },
    receiptReference: {
      type: String,
      trim: true,
      maxlength: [200, 'Receipt reference cannot exceed 200 characters'],
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Compound Index: Accelerates billing period summary queries sorted by date and categorized
OutsideExpenseSchema.index({ billingPeriod: 1, date: -1, category: 1 });

export const OutsideExpense: Model<IOutsideExpense> =
  mongoose.models.OutsideExpense ||
  mongoose.model<IOutsideExpense>('OutsideExpense', OutsideExpenseSchema);
