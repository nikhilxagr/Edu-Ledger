import mongoose, { Schema, Document, Model } from 'mongoose';
import { isValidLogicalMonth } from '../utils/date.js';
import { isValidPaise } from '../utils/money.js';
import { isSafeStudentId } from '../utils/studentId.js';

export interface IMessPayment extends Document {
  paymentId: string;
  billingPeriod: string;
  memberId: string;
  amountPaise: number;
  method: 'upi' | 'cash' | 'bank_transfer';
  upiReference: string | null;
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

const MessPaymentSchema = new Schema<IMessPayment>(
  {
    paymentId: { type: String, required: true, unique: true },
    billingPeriod: {
      type: String,
      required: true,
      index: true,
      validate: { validator: isValidLogicalMonth, message: 'Invalid YYYY-MM' },
    },
    memberId: {
      type: String,
      required: true,
      index: true,
      validate: { validator: isSafeStudentId, message: 'Invalid studentId' },
    },
    amountPaise: {
      type: Number,
      required: true,
      validate: { validator: (v: number) => isValidPaise(v) && v > 0, message: 'Must be positive paise' },
    },
    method: { type: String, enum: ['upi', 'cash', 'bank_transfer'], default: 'upi' },
    upiReference: { type: String, default: null, trim: true, maxlength: 100 },
    idempotencyKey: { type: String, required: true, unique: true },
    status: { type: String, enum: ['recorded', 'voided'], default: 'recorded', index: true },
    recordedAt: { type: Date, default: Date.now },
    recordedByRole: { type: String, required: true },
    voidedAt: { type: Date, default: null },
    voidedByRole: { type: String, default: null },
    voidReason: { type: String, default: null, trim: true, maxlength: 200 },
  },
  { collection: 'mess_payments', timestamps: true }
);

export const MessPayment: Model<IMessPayment> =
  mongoose.models.MessPayment || mongoose.model<IMessPayment>('MessPayment', MessPaymentSchema);

export interface IMessPaymentSettings extends Document {
  key: 'primary';
  receiverName: string;
  upiId: string | null;
  receiverMobile: string | null;
  revision: number;
  updatedAt: Date;
}

const MessPaymentSettingsSchema = new Schema<IMessPaymentSettings>(
  {
    key: { type: String, enum: ['primary'], default: 'primary', unique: true, required: true },
    receiverName: { type: String, default: 'Mess Coordinator', trim: true, maxlength: 100 },
    upiId: { type: String, default: null, trim: true, maxlength: 100 },
    receiverMobile: { type: String, default: null, trim: true, maxlength: 20 },
    revision: { type: Number, default: 0, min: 0 },
  },
  { collection: 'payment_settings', timestamps: true }
);

export const MessPaymentSettings: Model<IMessPaymentSettings> =
  mongoose.models.MessPaymentSettings ||
  mongoose.model<IMessPaymentSettings>('MessPaymentSettings', MessPaymentSettingsSchema);

export interface IMonthlySettlement extends Document {
  settlementId: string;
  billingPeriod: string;
  sequence: number;
  status: 'closed' | 'reopened';
  snapshot: {
    studentIds: string[];
    members: Record<
      string,
      {
        displayName: string;
        billAmountPaise: number;
        paidAmountPaise: number;
        remainingAmountPaise: number;
      }
    >;
    roomTotalPaise: number;
    roomPaidPaise: number;
  };
  closedAt: Date;
  closedByRole: string;
  reopenedAt: Date | null;
  reopenReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const MonthlySettlementSchema = new Schema<IMonthlySettlement>(
  {
    settlementId: { type: String, required: true, unique: true },
    billingPeriod: {
      type: String,
      required: true,
      index: true,
      validate: { validator: isValidLogicalMonth, message: 'Invalid YYYY-MM' },
    },
    sequence: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['closed', 'reopened'], default: 'closed', index: true },
    snapshot: { type: Schema.Types.Mixed, required: true },
    closedAt: { type: Date, default: Date.now },
    closedByRole: { type: String, default: 'super_admin' },
    reopenedAt: { type: Date, default: null },
    reopenReason: { type: String, default: null, trim: true, maxlength: 300 },
  },
  { collection: 'monthly_settlements', timestamps: true }
);

MonthlySettlementSchema.index(
  { billingPeriod: 1 },
  { unique: true, partialFilterExpression: { status: 'closed' } }
);
MonthlySettlementSchema.index({ billingPeriod: 1, sequence: 1 }, { unique: true });

export const MonthlySettlement: Model<IMonthlySettlement> =
  mongoose.models.MonthlySettlement ||
  mongoose.model<IMonthlySettlement>('MonthlySettlement', MonthlySettlementSchema);
