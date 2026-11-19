import mongoose, { Schema, Document, Model } from 'mongoose';
import { isSafeStudentId } from '../utils/studentId.js';

export interface IReminderSettings extends Document {
  key: 'singleton';
  reminders: {
    breakfast: { enabled: boolean; time: string };
    lunch: { enabled: boolean; time: string };
    snacks: { enabled: boolean; time: string };
    dinner: { enabled: boolean; time: string };
  };
  revision: number;
  updatedAt: Date;
}

const MealReminderEntrySchema = new Schema(
  {
    enabled: { type: Boolean, required: true, default: true },
    time: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  },
  { _id: false }
);

const ReminderSettingsSchema = new Schema<IReminderSettings>(
  {
    key: { type: String, enum: ['singleton'], default: 'singleton', unique: true, required: true },
    reminders: {
      breakfast: { type: MealReminderEntrySchema, default: () => ({ enabled: true, time: '08:00' }) },
      lunch: { type: MealReminderEntrySchema, default: () => ({ enabled: false, time: '12:30' }) },
      snacks: { type: MealReminderEntrySchema, default: () => ({ enabled: false, time: '17:00' }) },
      dinner: { type: MealReminderEntrySchema, default: () => ({ enabled: true, time: '19:30' }) },
    },
    revision: { type: Number, default: 0, min: 0 },
  },
  { collection: 'reminder_settings', timestamps: true }
);

export const ReminderSettings: Model<IReminderSettings> =
  mongoose.models.ReminderSettings ||
  mongoose.model<IReminderSettings>('ReminderSettings', ReminderSettingsSchema);

export interface IPushSubscription extends Document {
  memberId: string;
  endpoint: string;
  keys: { p256dh: string; auth: string };
  preferences: {
    breakfast: boolean;
    lunch: boolean;
    snacks: boolean;
    dinner: boolean;
  };
  userAgent: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const PushSubscriptionSchema = new Schema<IPushSubscription>(
  {
    memberId: {
      type: String,
      required: true,
      index: true,
      validate: { validator: isSafeStudentId, message: 'Invalid studentId' },
    },
    endpoint: { type: String, required: true, unique: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
    preferences: {
      breakfast: { type: Boolean, default: true },
      lunch: { type: Boolean, default: false },
      snacks: { type: Boolean, default: false },
      dinner: { type: Boolean, default: true },
    },
    userAgent: { type: String, default: null },
  },
  { collection: 'push_subscriptions', timestamps: true }
);

export const PushSubscription: Model<IPushSubscription> =
  mongoose.models.PushSubscription ||
  mongoose.model<IPushSubscription>('PushSubscription', PushSubscriptionSchema);

export interface IPushDelivery extends Document {
  dedupKey: string;
  date: string;
  mealType: string;
  memberId: string;
  sentAt: Date;
}

const PushDeliverySchema = new Schema<IPushDelivery>(
  {
    dedupKey: { type: String, required: true, unique: true },
    date: { type: String, required: true },
    mealType: { type: String, required: true },
    memberId: { type: String, required: true },
    sentAt: { type: Date, default: Date.now },
  },
  { collection: 'push_deliveries', timestamps: true }
);

export const PushDelivery: Model<IPushDelivery> =
  mongoose.models.PushDelivery ||
  mongoose.model<IPushDelivery>('PushDelivery', PushDeliverySchema);
