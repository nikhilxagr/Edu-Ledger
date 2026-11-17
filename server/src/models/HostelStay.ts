import mongoose, { Schema, Document, Model } from 'mongoose';
import { isValidLogicalDate } from '../utils/date.js';
import { isValidPaise } from '../utils/money.js';
import { isSafeStudentId } from '../utils/studentId.js';

export type StayStatus =
  | 'ACTIVE'
  | 'CHECKOUT_REQUESTED'
  | 'CHECKOUT_PENDING'
  | 'CHECKED_OUT'
  | 'CANCELLED';

export interface IHostelStay extends Document {
  stayId: string;
  memberId: string;
  joinedOn: string;
  expectedLeaveOn: string | null;
  actualLeftOn: string | null;
  status: StayStatus;
  initialRoomId: string;
  currentRoomId: string | null;
  revision: number;
  auditTrail: Array<{
    event: string;
    timestamp: Date;
    actorRole: string;
    note: string | null;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const HostelStaySchema = new Schema<IHostelStay>(
  {
    stayId: { type: String, required: true, unique: true, index: true },
    memberId: {
      type: String,
      required: true,
      index: true,
      validate: { validator: isSafeStudentId, message: 'Invalid studentId' },
    },
    joinedOn: {
      type: String,
      required: true,
      validate: { validator: isValidLogicalDate, message: 'Invalid YYYY-MM-DD' },
    },
    expectedLeaveOn: { type: String, default: null },
    actualLeftOn: { type: String, default: null },
    status: {
      type: String,
      enum: ['ACTIVE', 'CHECKOUT_REQUESTED', 'CHECKOUT_PENDING', 'CHECKED_OUT', 'CANCELLED'],
      default: 'ACTIVE',
      required: true,
      index: true,
    },
    initialRoomId: { type: String, required: true },
    currentRoomId: { type: String, default: null },
    revision: { type: Number, default: 0, min: 0 },
    auditTrail: { type: Schema.Types.Mixed, default: () => [] },
  },
  { collection: 'hostel_stays', timestamps: true }
);

export const HostelStay: Model<IHostelStay> =
  mongoose.models.HostelStay || mongoose.model<IHostelStay>('HostelStay', HostelStaySchema);

export interface IHostelDepositAccount extends Document {
  stayId: string;
  memberId: string;
  required: boolean;
  expectedDepositPaise: number;
  status: 'NOT_REQUIRED' | 'OPEN' | 'SETTLED';
  revision: number;
  createdAt: Date;
  updatedAt: Date;
}

const HostelDepositAccountSchema = new Schema<IHostelDepositAccount>(
  {
    stayId: { type: String, required: true, unique: true },
    memberId: {
      type: String,
      required: true,
      index: true,
      validate: { validator: isSafeStudentId, message: 'Invalid studentId' },
    },
    required: { type: Boolean, default: true },
    expectedDepositPaise: { type: Number, default: 0, validate: isValidPaise },
    status: { type: String, enum: ['NOT_REQUIRED', 'OPEN', 'SETTLED'], default: 'OPEN' },
    revision: { type: Number, default: 0, min: 0 },
  },
  { collection: 'hostel_deposit_accounts', timestamps: true }
);

export const HostelDepositAccount: Model<IHostelDepositAccount> =
  mongoose.models.HostelDepositAccount ||
  mongoose.model<IHostelDepositAccount>('HostelDepositAccount', HostelDepositAccountSchema);

export interface IHostelDepositTransaction extends Document {
  depositTransactionId: string;
  stayId: string;
  memberId: string;
  type: 'RECEIVED' | 'REFUNDED' | 'DEDUCTED';
  amountPaise: number;
  method: 'upi' | 'cash' | 'bank_transfer' | 'adjustment';
  reference: string | null;
  reason: string;
  idempotencyKey: string;
  status: 'recorded' | 'voided';
  recordedAt: Date;
  recordedByRole: string;
  voidedAt: Date | null;
  voidReason: string | null;
}

const HostelDepositTransactionSchema = new Schema<IHostelDepositTransaction>(
  {
    depositTransactionId: { type: String, required: true, unique: true },
    stayId: { type: String, required: true, index: true },
    memberId: {
      type: String,
      required: true,
      index: true,
      validate: { validator: isSafeStudentId, message: 'Invalid studentId' },
    },
    type: { type: String, enum: ['RECEIVED', 'REFUNDED', 'DEDUCTED'], required: true },
    amountPaise: {
      type: Number,
      required: true,
      validate: { validator: (v: number) => isValidPaise(v) && v > 0, message: 'Must be positive paise' },
    },
    method: { type: String, enum: ['upi', 'cash', 'bank_transfer', 'adjustment'], default: 'upi' },
    reference: { type: String, default: null, trim: true, maxlength: 120 },
    reason: { type: String, required: true, trim: true, maxlength: 300 },
    idempotencyKey: { type: String, required: true, unique: true },
    status: { type: String, enum: ['recorded', 'voided'], default: 'recorded' },
    recordedAt: { type: Date, default: Date.now },
    recordedByRole: { type: String, required: true },
    voidedAt: { type: Date, default: null },
    voidReason: { type: String, default: null },
  },
  { collection: 'hostel_deposit_transactions', timestamps: true }
);

export const HostelDepositTransaction: Model<IHostelDepositTransaction> =
  mongoose.models.HostelDepositTransaction ||
  mongoose.model<IHostelDepositTransaction>('HostelDepositTransaction', HostelDepositTransactionSchema);

export interface IHostelClearance extends Document {
  clearanceId: string;
  stayId: string;
  memberId: string;
  sequence: number;
  clearanceStatus: 'NO_DUES' | 'OUTSTANDING_DUES';
  validityStatus: 'ACTIVE' | 'REVOKED';
  summarySnapshot: Record<string, unknown>;
  issuedAt: Date;
  issuedByRole: string;
}

const HostelClearanceSchema = new Schema<IHostelClearance>(
  {
    clearanceId: { type: String, required: true, unique: true },
    stayId: { type: String, required: true, index: true },
    memberId: {
      type: String,
      required: true,
      validate: { validator: isSafeStudentId, message: 'Invalid studentId' },
    },
    sequence: { type: Number, required: true, min: 1 },
    clearanceStatus: { type: String, enum: ['NO_DUES', 'OUTSTANDING_DUES'], required: true },
    validityStatus: { type: String, enum: ['ACTIVE', 'REVOKED'], default: 'ACTIVE' },
    summarySnapshot: { type: Schema.Types.Mixed, required: true },
    issuedAt: { type: Date, default: Date.now },
    issuedByRole: { type: String, required: true },
  },
  { collection: 'hostel_clearances', timestamps: true }
);

export const HostelClearance: Model<IHostelClearance> =
  mongoose.models.HostelClearance ||
  mongoose.model<IHostelClearance>('HostelClearance', HostelClearanceSchema);
