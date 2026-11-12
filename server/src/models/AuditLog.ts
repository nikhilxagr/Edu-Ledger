import mongoose, { Schema, Document, Model } from 'mongoose';
import { AuditAction, AuditEntityType } from '../types/index.js';

export interface IAuditLog extends Document {
  performedBy: mongoose.Types.ObjectId | string;
  performerEmail?: string;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string;
  changesSummary: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  timestamp: Date;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    performedBy: {
      type: Schema.Types.Mixed,
      required: [true, 'Performing user/system identifier is required'],
      index: true,
    },
    performerEmail: {
      type: String,
      lowercase: true,
      trim: true,
    },
    action: {
      type: String,
      required: [true, 'Audit action is required'],
      enum: {
        values: [
          'CREATE',
          'UPDATE',
          'DELETE',
          'PUBLISH',
          'UNPUBLISH',
          'LOGIN',
          'SETTINGS_CHANGE',
          'ARCHIVE',
          'REACTIVATE',
          'VOID',
          'CLOSE',
          'REOPEN',
          'TRANSFER',
          'RECLASSIFY',
        ],
        message: 'Invalid audit action: {VALUE}',
      },
      index: true,
    },
    entityType: {
      type: String,
      required: [true, 'Entity type is required'],
      enum: {
        values: [
          'hostel_fee',
          'mess_log',
          'outside_expense',
          'budget',
          'billing_period',
          'published_report',
          'user',
          'setting',
          'system',
          'student',
          'room',
          'room_assignment',
          'room_fee_plan',
          'room_charge',
          'room_payment',
          'expense_reimbursement',
          'hostel_stay',
          'deposit',
          'clearance',
          'payment',
          'settlement',
          'reminder',
          'push_subscription',
        ],
        message: 'Invalid entity type: {VALUE}',
      },
      index: true,
    },
    entityId: {
      type: String,
      required: [true, 'Entity ID is required'],
      trim: true,
      index: true,
    },
    changesSummary: {
      type: String,
      required: [true, 'A safe, non-sensitive summary of changes is required'],
      maxlength: [2000, 'Changes summary cannot exceed 2000 characters'],
      trim: true,
    },
    details: {
      type: Schema.Types.Mixed,
      default: {},
    },
    ipAddress: {
      type: String,
      trim: true,
    },
    userAgent: {
      type: String,
      trim: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false }, // Audit logs are immutable append-only records
  }
);

// Compound indexes for performant audit queries
AuditLogSchema.index({ timestamp: -1, entityType: 1 });
AuditLogSchema.index({ performedBy: 1, timestamp: -1 });
AuditLogSchema.index({ entityType: 1, entityId: 1 });

export const AuditLog: Model<IAuditLog> =
  mongoose.models.AuditLog || mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
