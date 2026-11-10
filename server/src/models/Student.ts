import mongoose, { Schema, Document, Model } from 'mongoose';
import { isValidLogicalDate } from '../utils/date.js';
import { assertSafeStudentId } from '../utils/studentId.js';

export type StudentStatus = 'ACTIVE' | 'ARCHIVED';

export interface IStudent extends Document {
  studentId: string;
  displayName: string;
  status: StudentStatus;
  email: string | null;
  phone: string | null;
  mealEligibilityFrom: string | null;
  mealEligibilityUntil: string | null;
  rosterOrder: number;
  archivedAt: Date | null;
  archivedReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9][0-9 ()-]{5,31}$/;

const StudentSchema = new Schema<IStudent>(
  {
    studentId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      validate: {
        validator(val: string) {
          try {
            assertSafeStudentId(val);
            return true;
          } catch {
            return false;
          }
        },
        message: 'studentId must be a safe lowercase Mongo-key identifier',
      },
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    status: {
      type: String,
      required: true,
      enum: ['ACTIVE', 'ARCHIVED'],
      default: 'ACTIVE',
      index: true,
    },
    email: {
      type: String,
      default: null,
      trim: true,
      lowercase: true,
      maxlength: 254,
      validate: {
        validator: (v: string | null) => v === null || EMAIL_PATTERN.test(v),
        message: 'email must be null or a valid email address',
      },
    },
    phone: {
      type: String,
      default: null,
      trim: true,
      maxlength: 36,
      validate: {
        validator: (v: string | null) => v === null || PHONE_PATTERN.test(v),
        message: 'phone must be null or a valid contact number',
      },
    },
    mealEligibilityFrom: {
      type: String,
      default: null,
      validate: {
        validator: (v: string | null) => v === null || isValidLogicalDate(v),
        message: 'mealEligibilityFrom must be null or YYYY-MM-DD',
      },
    },
    mealEligibilityUntil: {
      type: String,
      default: null,
      validate: {
        validator: (v: string | null) => v === null || isValidLogicalDate(v),
        message: 'mealEligibilityUntil must be null or YYYY-MM-DD',
      },
    },
    rosterOrder: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: 'rosterOrder must be a safe non-negative integer',
      },
      index: true,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
    archivedReason: {
      type: String,
      default: null,
      trim: true,
      maxlength: 300,
    },
  },
  {
    collection: 'students',
    timestamps: true,
  }
);

StudentSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: { email: { $type: 'string' } },
  }
);
StudentSchema.index(
  { phone: 1 },
  {
    unique: true,
    partialFilterExpression: { phone: { $type: 'string' } },
  }
);
StudentSchema.index({ status: 1, rosterOrder: 1, studentId: 1 });

export const Student: Model<IStudent> =
  mongoose.models.Student || mongoose.model<IStudent>('Student', StudentSchema);
