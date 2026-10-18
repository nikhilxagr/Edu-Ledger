import mongoose, { Schema, Document, Model } from 'mongoose';
import { isValidBillingPeriod, isValidPaise } from '../utils/money.js';

export interface IPublishedReportSummary {
  totalExpensePaise: number;
  hostelAccommodationFeePaise: number; // ₹2,600 baseline = 260000 paise
  totalMessExpensePaise: number;
  totalOutsideExpensePaise: number;
  totalBudgetPaise: number;
  remainingBudgetPaise: number;
  messBillingMode: 'fixed' | 'per_meal';
  categoryBreakdownPaise?: Record<string, number>;
  amountChargedPaise?: number;
  amountPaidPaise?: number;
  outstandingAmountPaise?: number;
  budgetUtilizationPct?: number;
  averageDailySpendingPaise?: number;
  highestSpendingDayDate?: string;
  highestSpendingDayAmountPaise?: number;
  summaryText?: string;
}

export interface IPublishedReport extends Document {
  billingPeriod: string; // "YYYY-MM"
  isPublished: boolean;
  version: number;
  generatedAt: Date;
  publishedAt?: Date;
  publishedBy?: mongoose.Types.ObjectId;
  summarySnapshot: IPublishedReportSummary;
  snapshot?: IPublishedReportSummary; // Alias for summarySnapshot
  fullAnalyticsSnapshot?: any;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const SummarySnapshotSchema = new Schema<IPublishedReportSummary>(
  {
    totalExpensePaise: { type: Number, required: true, validate: isValidPaise },
    hostelAccommodationFeePaise: { type: Number, required: true, validate: isValidPaise },
    totalMessExpensePaise: { type: Number, required: true, validate: isValidPaise },
    totalOutsideExpensePaise: { type: Number, required: true, validate: isValidPaise },
    totalBudgetPaise: { type: Number, required: true, validate: isValidPaise },
    remainingBudgetPaise: { type: Number, required: true },
    messBillingMode: { type: String, enum: ['fixed', 'per_meal'], required: true },
    categoryBreakdownPaise: { type: Map, of: Number, default: {} },
    amountChargedPaise: { type: Number, default: 0 },
    amountPaidPaise: { type: Number, default: 0 },
    outstandingAmountPaise: { type: Number, default: 0 },
    budgetUtilizationPct: { type: Number, default: 0 },
    averageDailySpendingPaise: { type: Number, default: 0 },
    highestSpendingDayDate: { type: String },
    highestSpendingDayAmountPaise: { type: Number, default: 0 },
    summaryText: { type: String },
  },
  { _id: false }
);

const PublishedReportSchema = new Schema<IPublishedReport>(
  {
    billingPeriod: {
      type: String,
      required: [true, 'Billing period is required'],
      unique: true,
      index: true,
      validate: {
        validator: isValidBillingPeriod,
        message: 'Billing period must be formatted as YYYY-MM with a valid calendar month',
      },
    },
    isPublished: {
      type: Boolean,
      default: false,
      index: true,
    },
    version: {
      type: Number,
      default: 1,
    },
    generatedAt: {
      type: Date,
      default: Date.now,
    },
    publishedAt: {
      type: Date,
    },
    publishedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    summarySnapshot: {
      type: SummarySnapshotSchema,
      alias: 'snapshot',
      required: [true, 'Summary snapshot is required for published report'],
    },
    fullAnalyticsSnapshot: {
      type: Schema.Types.Mixed,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Compound Index: Optimizes public queries for published monthly reports
PublishedReportSchema.index({ isPublished: 1, billingPeriod: -1 });

export const PublishedReport: Model<IPublishedReport> =
  mongoose.models.PublishedReport ||
  mongoose.model<IPublishedReport>('PublishedReport', PublishedReportSchema);
