import mongoose, { Schema, Document, Model } from 'mongoose';
import { MessBillingMode, HostelChargeStatus } from '../types/index.js';
import { isValidBillingPeriod, isValidPaise } from '../utils/money.js';

export interface IMessBillingPeriod extends Document {
  billingPeriod: string; // "YYYY-MM"
  billingMode: MessBillingMode; // 'fixed' | 'per_meal'
  fixedFeePaise?: number; // Integer paise if mode === 'fixed'
  fixedPaymentStatus?: HostelChargeStatus;
  status: 'active' | 'closed';
  totalCalculatedMessExpensePaise: number;
  ratesPaise?: {
    breakfast?: number;
    lunch?: number;
    snacks?: number;
    dinner?: number;
  };
  remarks?: string;
  createdAt: Date;
  updatedAt: Date;
}

const MessBillingPeriodSchema = new Schema<IMessBillingPeriod>(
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
    billingMode: {
      type: String,
      enum: {
        values: ['fixed', 'per_meal'],
        message: 'Billing mode must be either fixed or per_meal',
      },
      required: [true, 'Mess billing mode is required'],
    },
    fixedFeePaise: {
      type: Number,
      validate: {
        validator: (val: unknown) => val === undefined || (typeof val === 'number' && isValidPaise(val)),
        message: 'Fixed fee must be a non-negative integer represented in paise',
      },
    },
    fixedPaymentStatus: {
      type: String,
      enum: {
        values: ['pending', 'paid', 'waived'],
        message: 'Payment status must be pending, paid, or waived',
      },
      default: 'pending',
    },
    status: {
      type: String,
      enum: {
        values: ['active', 'closed'],
        message: 'Status must be active or closed',
      },
      default: 'active',
    },
    totalCalculatedMessExpensePaise: {
      type: Number,
      default: 0,
      validate: {
        validator: isValidPaise,
        message: 'Total mess expense must be a non-negative integer represented in paise',
      },
    },
    ratesPaise: {
      breakfast: { type: Number, validate: (val: unknown) => val === undefined || isValidPaise(val) },
      lunch: { type: Number, validate: (val: unknown) => val === undefined || isValidPaise(val) },
      snacks: { type: Number, validate: (val: unknown) => val === undefined || isValidPaise(val) },
      dinner: { type: Number, validate: (val: unknown) => val === undefined || isValidPaise(val) },
    },
    remarks: {
      type: String,
      trim: true,
      maxlength: [500, 'Remarks cannot exceed 500 characters'],
    },
  },
  {
    timestamps: true,
  }
);

// Pre-validate hook: Enforce that if mode is fixed, fixedFeePaise must be specified and positive
MessBillingPeriodSchema.pre('validate', function (next) {
  if (this.billingMode === 'fixed' && (this.fixedFeePaise === undefined || this.fixedFeePaise === null || this.fixedFeePaise <= 0)) {
    this.invalidate('fixedFeePaise', 'Fixed fee in paise must be a positive integer when billing mode is fixed');
  }
  next();
});

export const MessBillingPeriod: Model<IMessBillingPeriod> =
  mongoose.models.MessBillingPeriod ||
  mongoose.model<IMessBillingPeriod>('MessBillingPeriod', MessBillingPeriodSchema);
