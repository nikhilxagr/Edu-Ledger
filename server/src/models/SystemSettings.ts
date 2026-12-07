import mongoose, { Schema, Document, Model } from 'mongoose';
import { APP_TIMEZONE, isValidLogicalDate } from '../utils/date.js';
import { DEFAULT_HOSTEL_FEE_PAISE, DEFAULT_MEAL_RATES_PAISE, isValidPaise } from '../utils/money.js';

export interface ISystemSettings extends Document {
  key: 'singleton';
  financialStartDate: string | null;
  timezone: string;
  institutionName: string;
  hostelName: string;
  academicTerm: string;
  defaultHostelFeePaise: number;
  defaultMealRatesPaise: {
    breakfast: number;
    lunch: number;
    snacks: number;
    dinner: number;
  };
  revision: number;
  configuredAt: Date | null;
  configuredBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const SystemSettingsSchema = new Schema<ISystemSettings>(
  {
    key: {
      type: String,
      enum: ['singleton'],
      default: 'singleton',
      unique: true,
      required: true,
    },
    financialStartDate: {
      type: String,
      default: null,
      validate: {
        validator: (v: string | null) => v === null || isValidLogicalDate(v),
        message: 'financialStartDate must be null or YYYY-MM-DD',
      },
    },
    timezone: {
      type: String,
      default: APP_TIMEZONE,
      required: true,
    },
    institutionName: {
      type: String,
      default: 'Ahilya Sadan, Dayal Residency, Lucknow',
      trim: true,
      maxlength: 120,
    },
    hostelName: {
      type: String,
      default: 'Ahilya Sadan, Dayal Residency, Lucknow',
      trim: true,
      maxlength: 120,
    },
    academicTerm: {
      type: String,
      default: '2026-27',
      trim: true,
      maxlength: 60,
    },
    defaultHostelFeePaise: {
      type: Number,
      default: DEFAULT_HOSTEL_FEE_PAISE,
      validate: isValidPaise,
    },
    defaultMealRatesPaise: {
      breakfast: { type: Number, default: DEFAULT_MEAL_RATES_PAISE.breakfast, validate: isValidPaise },
      lunch: { type: Number, default: DEFAULT_MEAL_RATES_PAISE.lunch, validate: isValidPaise },
      snacks: { type: Number, default: DEFAULT_MEAL_RATES_PAISE.snacks, validate: isValidPaise },
      dinner: { type: Number, default: DEFAULT_MEAL_RATES_PAISE.dinner, validate: isValidPaise },
    },
    revision: {
      type: Number,
      default: 0,
      min: 0,
    },
    configuredAt: {
      type: Date,
      default: null,
    },
    configuredBy: {
      type: String,
      default: null,
    },
  },
  {
    collection: 'system_settings',
    timestamps: true,
  }
);

export const SystemSettings: Model<ISystemSettings> =
  mongoose.models.SystemSettings ||
  mongoose.model<ISystemSettings>('SystemSettings', SystemSettingsSchema);
