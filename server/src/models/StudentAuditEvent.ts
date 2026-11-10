import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IStudentAuditEvent extends Document {
  eventId: string;
  studentId: string;
  eventType: 'CREATED' | 'UPDATED' | 'ARCHIVED' | 'REACTIVATED';
  actorRole: string;
  actorEmail: string | null;
  reason: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  createdAt: Date;
}

const StudentAuditEventSchema = new Schema<IStudentAuditEvent>(
  {
    eventId: { type: String, required: true, unique: true },
    studentId: { type: String, required: true, index: true },
    eventType: {
      type: String,
      required: true,
      enum: ['CREATED', 'UPDATED', 'ARCHIVED', 'REACTIVATED'],
    },
    actorRole: { type: String, required: true },
    actorEmail: { type: String, default: null },
    reason: { type: String, required: true, trim: true, maxlength: 300 },
    before: { type: Schema.Types.Mixed, default: null },
    after: { type: Schema.Types.Mixed, default: null },
  },
  {
    collection: 'student_audit_events',
    timestamps: { createdAt: true, updatedAt: false },
  }
);

export const StudentAuditEvent: Model<IStudentAuditEvent> =
  mongoose.models.StudentAuditEvent ||
  mongoose.model<IStudentAuditEvent>('StudentAuditEvent', StudentAuditEventSchema);
