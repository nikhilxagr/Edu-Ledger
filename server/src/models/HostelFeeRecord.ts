import mongoose, { Schema, Document, Model } from 'mongoose';
import { HostelChargeStatus } from '../types/index.js';
import { DEFAULT_HOSTEL_FEE_PAISE, isValidBillingPeriod, isValidPaise } from '../utils/money.js';

export interface IHostelFeeRecord extends Document {
  billingPeriod: string; // "YYYY-MM"
  amountPaise: number; // Integer paise (Default: 260000 = ₹2,600)
  status: HostelChargeStatus;
  effectiveDate: Date;
  paidDate?: Date;
  receiptReference?: string;
  remarks?: string;
  isOverridden: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const HostelFeeRecordSchema = new Schema<IHostelFeeRecord>(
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
    amountPaise: {
      type: Number,
      required: [true, 'Amount in paise is required'],
      default: DEFAULT_HOSTEL_FEE_PAISE,
      validate: {
        validator: isValidPaise,
        message: 'Hostel fee amount must be a non-negative integer represented in paise',
      },
    },
    status: {
      type: String,
      enum: {
        values: ['pending', 'paid', 'waived'],
        message: 'Status must be pending, paid, or waived',
      },
      default: 'pending',
      index: true,
    },
    effectiveDate: {
      type: Date,
      required: [true, 'Effective date is required'],
      default: Date.now,
    },
    paidDate: {
      type: Date,
    },
    receiptReference: {
      type: String,
      trim: true,
      maxlength: [100, 'Receipt reference cannot exceed 100 characters'],
    },
    remarks: {
      type: String,
      trim: true,
      maxlength: [500, 'Remarks cannot exceed 500 characters'],
    },
    isOverridden: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

export const HostelFeeRecord: Model<IHostelFeeRecord> =
  mongoose.models.HostelFeeRecord ||
  mongoose.model<IHostelFeeRecord>('HostelFeeRecord', HostelFeeRecordSchema);
