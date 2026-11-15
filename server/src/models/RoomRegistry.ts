import mongoose, { Schema, Document, Model } from 'mongoose';
import { isValidPaise, isValidBillingPeriod } from '../utils/money.js';
import { isValidLogicalDate } from '../utils/date.js';
import { isSafeStudentId } from '../utils/studentId.js';

export interface IRoom extends Document {
  roomId: string;
  roomNumber: string;
  roomLabel: string;
  capacity: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const RoomSchema = new Schema<IRoom>(
  {
    roomId: { type: String, required: true, unique: true, trim: true },
    roomNumber: { type: String, required: true, unique: true, trim: true, maxlength: 20 },
    roomLabel: { type: String, default: '', trim: true, maxlength: 60 },
    capacity: { type: Number, required: true, min: 1, max: 10, default: 2 },
    active: { type: Boolean, default: true, required: true },
  },
  { collection: 'rooms', timestamps: true }
);

export const Room: Model<IRoom> =
  mongoose.models.Room || mongoose.model<IRoom>('Room', RoomSchema);

export interface IRoomAssignment extends Document {
  assignmentId: string;
  memberId: string;
  roomId: string;
  effectiveFromMonth: string;
  effectiveUntilMonth: string | null;
  effectiveFromDate: string | null;
  effectiveUntilDate: string | null;
  createdByRole: string;
  createdAt: Date;
  updatedAt: Date;
}

const RoomAssignmentSchema = new Schema<IRoomAssignment>(
  {
    assignmentId: { type: String, required: true, unique: true },
    memberId: {
      type: String,
      required: true,
      index: true,
      validate: { validator: isSafeStudentId, message: 'Invalid studentId' },
    },
    roomId: { type: String, required: true, index: true },
    effectiveFromMonth: {
      type: String,
      required: true,
      validate: { validator: isValidBillingPeriod, message: 'Invalid YYYY-MM' },
    },
    effectiveUntilMonth: {
      type: String,
      default: null,
      validate: {
        validator: (v: string | null) => v === null || isValidBillingPeriod(v),
        message: 'Invalid YYYY-MM',
      },
    },
    effectiveFromDate: {
      type: String,
      default: null,
      validate: {
        validator: (v: string | null) => v === null || isValidLogicalDate(v),
        message: 'Invalid YYYY-MM-DD',
      },
    },
    effectiveUntilDate: {
      type: String,
      default: null,
      validate: {
        validator: (v: string | null) => v === null || isValidLogicalDate(v),
        message: 'Invalid YYYY-MM-DD',
      },
    },
    createdByRole: { type: String, required: true },
  },
  { collection: 'room_assignments', timestamps: true }
);

export const RoomAssignment: Model<IRoomAssignment> =
  mongoose.models.RoomAssignment ||
  mongoose.model<IRoomAssignment>('RoomAssignment', RoomAssignmentSchema);

export interface IRoomFeePlan extends Document {
  feePlanId: string;
  memberId: string;
  amountPaise: number;
  effectiveFromMonth: string;
  effectiveUntilMonth: string | null;
  dueDay: number;
  reason: string;
  createdByRole: string;
  createdAt: Date;
  updatedAt: Date;
}

const RoomFeePlanSchema = new Schema<IRoomFeePlan>(
  {
    feePlanId: { type: String, required: true, unique: true },
    memberId: {
      type: String,
      required: true,
      index: true,
      validate: { validator: isSafeStudentId, message: 'Invalid studentId' },
    },
    amountPaise: { type: Number, required: true, validate: isValidPaise },
    effectiveFromMonth: {
      type: String,
      required: true,
      validate: { validator: isValidBillingPeriod, message: 'Invalid YYYY-MM' },
    },
    effectiveUntilMonth: {
      type: String,
      default: null,
      validate: {
        validator: (v: string | null) => v === null || isValidBillingPeriod(v),
        message: 'Invalid YYYY-MM',
      },
    },
    dueDay: { type: Number, required: true, min: 1, max: 28, default: 5 },
    reason: { type: String, default: 'Standard monthly room rent plan', trim: true, maxlength: 200 },
    createdByRole: { type: String, required: true },
  },
  { collection: 'room_fee_plans', timestamps: true }
);

export const RoomFeePlan: Model<IRoomFeePlan> =
  mongoose.models.RoomFeePlan ||
  mongoose.model<IRoomFeePlan>('RoomFeePlan', RoomFeePlanSchema);

export interface IRoomChargeAdjustment {
  adjustmentId: string;
  amountPaise: number; // Can be positive or negative safe integer
  reason: string;
  createdAt: Date;
  createdByRole: string;
}

export interface IRoomCharge extends Document {
  chargeId: string;
  memberId: string;
  roomId: string;
  roomNumber: string;
  month: string;
  feePlanId: string;
  baseAmountPaise: number;
  dueDate: string;
  status: 'issued' | 'cancelled';
  adjustments: IRoomChargeAdjustment[];
  issuedAt: Date;
  issuedByRole: string;
  cancelledAt: Date | null;
  cancelReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const RoomChargeAdjustmentSchema = new Schema<IRoomChargeAdjustment>(
  {
    adjustmentId: { type: String, required: true },
    amountPaise: {
      type: Number,
      required: true,
      validate: { validator: Number.isSafeInteger, message: 'Must be safe integer paise' },
    },
    reason: { type: String, required: true, trim: true, maxlength: 200 },
    createdAt: { type: Date, required: true, default: Date.now },
    createdByRole: { type: String, required: true },
  },
  { _id: false }
);

const RoomChargeSchema = new Schema<IRoomCharge>(
  {
    chargeId: { type: String, required: true, unique: true },
    memberId: {
      type: String,
      required: true,
      validate: { validator: isSafeStudentId, message: 'Invalid studentId' },
    },
    roomId: { type: String, required: true },
    roomNumber: { type: String, required: true, trim: true, maxlength: 20 },
    month: {
      type: String,
      required: true,
      validate: { validator: isValidBillingPeriod, message: 'Invalid YYYY-MM' },
    },
    feePlanId: { type: String, required: true },
    baseAmountPaise: { type: Number, required: true, validate: isValidPaise },
    dueDate: {
      type: String,
      required: true,
      validate: { validator: isValidLogicalDate, message: 'Invalid YYYY-MM-DD' },
    },
    status: { type: String, enum: ['issued', 'cancelled'], default: 'issued', required: true },
    adjustments: { type: [RoomChargeAdjustmentSchema], default: () => [] },
    issuedAt: { type: Date, required: true, default: Date.now },
    issuedByRole: { type: String, required: true },
    cancelledAt: { type: Date, default: null },
    cancelReason: { type: String, default: null, trim: true, maxlength: 200 },
  },
  { collection: 'room_charges', timestamps: true }
);

RoomChargeSchema.index({ memberId: 1, month: 1 }, { unique: true });
RoomChargeSchema.index({ month: 1 });

export const RoomCharge: Model<IRoomCharge> =
  mongoose.models.RoomCharge || mongoose.model<IRoomCharge>('RoomCharge', RoomChargeSchema);

export interface IRoomPayment extends Document {
  roomPaymentId: string;
  chargeId: string;
  memberId: string;
  month: string;
  amountPaise: number;
  method: 'upi' | 'cash' | 'bank_transfer' | 'other';
  reference: string | null;
  idempotencyKey: string;
  status: 'verified' | 'voided';
  recordedAt: Date;
  recordedByRole: string;
  voidedAt: Date | null;
  voidedByRole: string | null;
  voidReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const RoomPaymentSchema = new Schema<IRoomPayment>(
  {
    roomPaymentId: { type: String, required: true, unique: true },
    chargeId: { type: String, required: true, index: true },
    memberId: {
      type: String,
      required: true,
      index: true,
      validate: { validator: isSafeStudentId, message: 'Invalid studentId' },
    },
    month: { type: String, required: true, index: true },
    amountPaise: {
      type: Number,
      required: true,
      validate: { validator: (v: number) => isValidPaise(v) && v > 0, message: 'Must be positive paise' },
    },
    method: { type: String, enum: ['upi', 'cash', 'bank_transfer', 'other'], required: true },
    reference: { type: String, default: null, trim: true, maxlength: 100 },
    idempotencyKey: { type: String, required: true, unique: true },
    status: { type: String, enum: ['verified', 'voided'], default: 'verified', required: true },
    recordedAt: { type: Date, required: true, default: Date.now },
    recordedByRole: { type: String, required: true },
    voidedAt: { type: Date, default: null },
    voidedByRole: { type: String, default: null },
    voidReason: { type: String, default: null, trim: true, maxlength: 200 },
  },
  { collection: 'room_payments', timestamps: true }
);

export const RoomPayment: Model<IRoomPayment> =
  mongoose.models.RoomPayment || mongoose.model<IRoomPayment>('RoomPayment', RoomPaymentSchema);

export interface IRoomPaymentSettings extends Document {
  key: 'singleton';
  recipientMode: 'hostel_owner' | 'admin_collector';
  recipientName: string;
  upiId: string | null;
  receiverMobile: string | null;
  instructions: string;
  updatedByRole: string;
  createdAt: Date;
  updatedAt: Date;
}

const RoomPaymentSettingsSchema = new Schema<IRoomPaymentSettings>(
  {
    key: { type: String, enum: ['singleton'], default: 'singleton', unique: true, required: true },
    recipientMode: { type: String, enum: ['hostel_owner', 'admin_collector'], default: 'hostel_owner' },
    recipientName: { type: String, default: 'Hostel Owner', trim: true, maxlength: 100 },
    upiId: { type: String, default: null, trim: true, maxlength: 100 },
    receiverMobile: { type: String, default: null, trim: true, maxlength: 20 },
    instructions: { type: String, default: '', trim: true, maxlength: 500 },
    updatedByRole: { type: String, default: 'super_admin' },
  },
  { collection: 'room_payment_settings', timestamps: true }
);

export const RoomPaymentSettings: Model<IRoomPaymentSettings> =
  mongoose.models.RoomPaymentSettings ||
  mongoose.model<IRoomPaymentSettings>('RoomPaymentSettings', RoomPaymentSettingsSchema);
