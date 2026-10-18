import mongoose, { Schema, Document, Model } from 'mongoose';
import { MealType } from '../types/index.js';
import { isValidBillingPeriod, isValidDateString, isValidPaise, MEAL_TYPES } from '../utils/money.js';

export interface IMealRecord extends Document {
  billingPeriod: string; // "YYYY-MM"
  date: string; // "YYYY-MM-DD"
  mealType: MealType;
  ratePaise: number; // Integer paise
  attended: boolean;
  costPaise: number; // ratePaise * (attended ? 1 : 0)
  isChargeable: boolean; // false when Fixed Monthly Mess Mode is active
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const MealRecordSchema = new Schema<IMealRecord>(
  {
    billingPeriod: {
      type: String,
      required: [true, 'Billing period is required'],
      validate: {
        validator: isValidBillingPeriod,
        message: 'Billing period must be formatted as YYYY-MM with a valid calendar month',
      },
      index: true,
    },
    date: {
      type: String,
      required: [true, 'Date is required'],
      validate: {
        validator: isValidDateString,
        message: 'Date must be formatted as YYYY-MM-DD with a valid calendar date',
      },
    },
    mealType: {
      type: String,
      enum: {
        values: MEAL_TYPES,
        message: 'Meal type must be breakfast, lunch, snacks, or dinner',
      },
      required: [true, 'Meal type is required'],
    },
    ratePaise: {
      type: Number,
      required: [true, 'Meal rate in paise is required'],
      validate: {
        validator: isValidPaise,
        message: 'Rate must be a non-negative integer represented in paise',
      },
    },
    attended: {
      type: Boolean,
      default: true,
    },
    costPaise: {
      type: Number,
      required: [true, 'Billed cost in paise is required'],
      validate: {
        validator: isValidPaise,
        message: 'Cost must be a non-negative integer represented in paise',
      },
    },
    isChargeable: {
      type: Boolean,
      default: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [200, 'Notes cannot exceed 200 characters'],
    },
  },
  {
    timestamps: true,
  }
);

// Compound Unique Index: Prevent duplicate meal entries for the same date and meal type within a billing period
MealRecordSchema.index(
  { billingPeriod: 1, date: 1, mealType: 1 },
  { unique: true }
);

// Pre-validate hook: Compute costPaise accurately before saving
MealRecordSchema.pre('validate', function (next) {
  if (this.isNew || this.isModified('attended') || this.isModified('ratePaise') || this.isModified('isChargeable')) {
    if (!this.isChargeable || !this.attended) {
      this.costPaise = 0;
    } else {
      this.costPaise = this.ratePaise;
    }
  }
  next();
});

export const MealRecord: Model<IMealRecord> =
  mongoose.models.MealRecord ||
  mongoose.model<IMealRecord>('MealRecord', MealRecordSchema);
