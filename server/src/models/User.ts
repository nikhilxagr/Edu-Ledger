import mongoose, { Schema, Document, Model } from 'mongoose';
import { UserRole, UserStatus } from '../types/index.js';
import { isSafeStudentId } from '../utils/studentId.js';

export interface IUser extends Document {
  displayName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  memberId?: string | null;
  status: UserStatus;
  tokenVersion: number;
  sessionsRevokedAt?: Date;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  toSafeJSON(): Record<string, unknown>;
}

const UserSchema = new Schema<IUser>(
  {
    displayName: {
      type: String,
      required: [true, 'Display name is required'],
      trim: true,
      minlength: [2, 'Display name must be at least 2 characters'],
      maxlength: [100, 'Display name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email address format'],
      index: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
    },
    role: {
      type: String,
      enum: {
        values: ['super_admin', 'admin', 'member', 'public_user'],
        message: 'Role must be super_admin, admin, member, or public_user',
      },
      default: 'public_user',
      index: true,
    },
    memberId: {
      type: String,
      default: null,
      validate: {
        validator: (val: string | null | undefined) => val == null || isSafeStudentId(val),
        message: 'memberId must be null or a valid safe student identifier',
      },
    },
    status: {
      type: String,
      enum: {
        values: ['active', 'suspended'],
        message: 'Status must be active or suspended',
      },
      default: 'active',
      index: true,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    sessionsRevokedAt: {
      type: Date,
    },
    lastLoginAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Method to safely strip sensitive hashes from API output
UserSchema.methods.toSafeJSON = function (): Record<string, unknown> {
  const obj = this.toObject();
  delete obj.passwordHash;
  delete obj.__v;
  return obj;
};

UserSchema.index(
  { memberId: 1 },
  {
    unique: true,
    partialFilterExpression: { memberId: { $type: 'string' } },
  }
);

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
