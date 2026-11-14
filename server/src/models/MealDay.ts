import mongoose, { Schema, Document, Model } from 'mongoose';
import { MealType } from '../types/index.js';
import { isValidLogicalDate } from '../utils/date.js';
import { isValidPaise, MEAL_TYPES } from '../utils/money.js';
import { isSafeStudentId } from '../utils/studentId.js';

export type MealParticipationStatus = 'taking' | 'skip' | 'not_set';

export interface IPlateShare {
  shares: Map<string, number>;
}

export interface IMealAllocation {
  mode: 'default' | 'custom';
  plates: IPlateShare[];
}

export interface IMealPriceOverride {
  pricePaise: number;
  reason?: string | null;
}

export interface IMealAuditEntry {
  changedAt: Date;
  actorRole: string;
  actorEmail: string | null;
  actorMemberId: string | null;
  mealType: MealType;
  changeKind: 'status' | 'allocation' | 'price';
  memberId?: string | null;
  from?: unknown;
  to?: unknown;
  reason?: string | null;
}

export interface IMealDay extends Document {
  date: string;
  billingPeriod: string;
  participantOrder: string[];
  statuses: Record<MealType, Map<string, MealParticipationStatus>>;
  allocations: Record<MealType, IMealAllocation | null>;
  priceOverrides: Record<MealType, IMealPriceOverride | null>;
  revision: number;
  changes: IMealAuditEntry[];
  createdAt: Date;
  updatedAt: Date;
}

function safeMapValidator(mapVal: Map<string, unknown> | Record<string, unknown>): boolean {
  const keys = mapVal instanceof Map ? [...mapVal.keys()] : Object.keys(mapVal ?? {});
  return keys.every((k) => isSafeStudentId(k));
}

const PlateSchema = new Schema<IPlateShare>(
  {
    shares: {
      type: Map,
      of: {
        type: Number,
        required: true,
        min: 0,
        max: 6,
        validate: { validator: Number.isInteger, message: 'Share units must be integers 0..6' },
      },
      required: true,
      default: () => new Map(),
      validate: {
        validator: safeMapValidator,
        message: 'Plate shares contain an unsafe student identifier',
      },
    },
  },
  { _id: false }
);

const MealAllocationSchema = new Schema<IMealAllocation>(
  {
    mode: { type: String, enum: ['default', 'custom'], default: 'custom', required: true },
    plates: { type: [PlateSchema], default: () => [], required: true },
  },
  { _id: false }
);

const MealPriceOverrideSchema = new Schema<IMealPriceOverride>(
  {
    pricePaise: { type: Number, required: true, validate: isValidPaise },
    reason: { type: String, trim: true, maxlength: 200, default: null },
  },
  { _id: false }
);

function statusMapField() {
  return {
    type: Map,
    of: {
      type: String,
      enum: ['taking', 'skip', 'not_set'],
      required: true,
      default: 'not_set',
    },
    default: () => new Map(),
    validate: {
      validator: safeMapValidator,
      message: 'Meal statuses contain an unsafe student identifier',
    },
  };
}

const MealAuditEntrySchema = new Schema<IMealAuditEntry>(
  {
    changedAt: { type: Date, required: true, default: Date.now },
    actorRole: { type: String, required: true },
    actorEmail: { type: String, default: null },
    actorMemberId: { type: String, default: null },
    mealType: { type: String, enum: MEAL_TYPES, required: true },
    changeKind: { type: String, enum: ['status', 'allocation', 'price'], required: true },
    memberId: { type: String, default: null },
    from: { type: Schema.Types.Mixed, default: null },
    to: { type: Schema.Types.Mixed, default: null },
    reason: { type: String, default: null },
  },
  { _id: false }
);

const MealDaySchema = new Schema<IMealDay>(
  {
    date: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      validate: {
        validator: isValidLogicalDate,
        message: 'date must be formatted as YYYY-MM-DD',
      },
    },
    billingPeriod: {
      type: String,
      required: true,
      index: true,
      match: /^\d{4}-\d{2}$/,
    },
    participantOrder: {
      type: [String],
      required: true,
      default: () => [],
      validate: {
        validator: (ids: string[]) =>
          new Set(ids).size === ids.length && ids.every((id) => isSafeStudentId(id)),
        message: 'participantOrder must contain distinct safe student IDs',
      },
    },
    statuses: {
      breakfast: statusMapField(),
      lunch: statusMapField(),
      snacks: statusMapField(),
      dinner: statusMapField(),
    },
    allocations: {
      breakfast: { type: MealAllocationSchema, default: null },
      lunch: { type: MealAllocationSchema, default: null },
      snacks: { type: MealAllocationSchema, default: null },
      dinner: { type: MealAllocationSchema, default: null },
    },
    priceOverrides: {
      breakfast: { type: MealPriceOverrideSchema, default: null },
      lunch: { type: MealPriceOverrideSchema, default: null },
      snacks: { type: MealPriceOverrideSchema, default: null },
      dinner: { type: MealPriceOverrideSchema, default: null },
    },
    revision: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    changes: {
      type: [MealAuditEntrySchema],
      default: () => [],
    },
  },
  {
    collection: 'meal_days',
    timestamps: true,
  }
);

export const MealDay: Model<IMealDay> =
  mongoose.models.MealDay || mongoose.model<IMealDay>('MealDay', MealDaySchema);
