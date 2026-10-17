import mongoose, { Schema, Document, Model } from 'mongoose';
import { CategoryBudgetsPaise } from '../types/index.js';
import { isValidBillingPeriod, isValidPaise } from '../utils/money.js';

export interface IMonthlyBudget extends Document {
  billingPeriod: string; // "YYYY-MM"
  totalBudgetPaise: number; // Integer paise
  categoryBudgetsPaise: CategoryBudgetsPaise;
  notes?: string;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CategoryBudgetsPaiseSchema = new Schema<CategoryBudgetsPaise>(
  {
    hostelAccommodationPaise: { type: Number, validate: (v: number) => v === undefined || isValidPaise(v) },
    hostelMessPaise: { type: Number, validate: (v: number) => v === undefined || isValidPaise(v) },
    restaurantsPaise: { type: Number, validate: (v: number) => v === undefined || isValidPaise(v) },
    streetFoodPaise: { type: Number, validate: (v: number) => v === undefined || isValidPaise(v) },
    onlineOrderPaise: { type: Number, validate: (v: number) => v === undefined || isValidPaise(v) },
    snacksPaise: { type: Number, validate: (v: number) => v === undefined || isValidPaise(v) },
    groceriesPaise: { type: Number, validate: (v: number) => v === undefined || isValidPaise(v) },
    beveragesPaise: { type: Number, validate: (v: number) => v === undefined || isValidPaise(v) },
    otherPaise: { type: Number, validate: (v: number) => v === undefined || isValidPaise(v) },
  },
  { _id: false }
);

const MonthlyBudgetSchema = new Schema<IMonthlyBudget>(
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
    totalBudgetPaise: {
      type: Number,
      required: [true, 'Total budget in paise is required'],
      validate: {
        validator: (val: number) => isValidPaise(val) && val > 0,
        message: 'Total budget must be a positive integer represented in paise',
      },
    },
    categoryBudgetsPaise: {
      type: CategoryBudgetsPaiseSchema,
      default: {},
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

export const MonthlyBudget: Model<IMonthlyBudget> =
  mongoose.models.MonthlyBudget ||
  mongoose.model<IMonthlyBudget>('MonthlyBudget', MonthlyBudgetSchema);
