import { randomUUID } from 'node:crypto';
import { Student, IStudent } from '../models/Student.js';
import { StudentAuditEvent } from '../models/StudentAuditEvent.js';
import { User, IUser } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { isValidLogicalDate } from '../utils/date.js';
import { AppError, ConflictError, NotFoundError } from '../utils/errors.js';
import { generateStudentId, assertSafeStudentId } from '../utils/studentId.js';
import { runFinancialTransaction } from '../utils/financialTransaction.js';

function pickSnapshot(student: Pick<IStudent, 'studentId' | 'displayName' | 'status' | 'email' | 'phone' | 'mealEligibilityFrom' | 'mealEligibilityUntil' | 'rosterOrder'>) {
  return {
    studentId: student.studentId,
    displayName: student.displayName,
    status: student.status,
    email: student.email,
    phone: student.phone,
    mealEligibilityFrom: student.mealEligibilityFrom,
    mealEligibilityUntil: student.mealEligibilityUntil,
    rosterOrder: student.rosterOrder,
  };
}

function validateEligibilityWindow(from: string | null | undefined, until: string | null | undefined) {
  if (from && !isValidLogicalDate(from)) {
    throw new AppError('mealEligibilityFrom must be YYYY-MM-DD or null.', 400, 'VALIDATION_ERROR');
  }
  if (until && !isValidLogicalDate(until)) {
    throw new AppError('mealEligibilityUntil must be YYYY-MM-DD or null.', 400, 'VALIDATION_ERROR');
  }
  if (until && !from) {
    throw new AppError('mealEligibilityFrom is required when mealEligibilityUntil is set.', 400, 'VALIDATION_ERROR');
  }
  if (from && until && until < from) {
    throw new AppError('mealEligibilityUntil cannot precede mealEligibilityFrom.', 400, 'VALIDATION_ERROR');
  }
}

export const studentService = {
  async createStudent(params: {
    studentId?: string;
    displayName: string;
    email?: string | null;
    phone?: string | null;
    mealEligibilityFrom?: string | null;
    mealEligibilityUntil?: string | null;
    reason: string;
    actor: IUser;
  }) {
    const displayName = String(params.displayName || '').trim();
    if (!displayName) {
      throw new AppError('displayName is required.', 400, 'VALIDATION_ERROR');
    }
    const reason = String(params.reason || '').trim();
    if (!reason) {
      throw new AppError('reason is required.', 400, 'VALIDATION_ERROR');
    }

    const email = params.email ? params.email.trim().toLowerCase() : null;
    const phone = params.phone ? params.phone.trim() : null;
    const from = params.mealEligibilityFrom ?? null;
    const until = params.mealEligibilityUntil ?? null;
    validateEligibilityWindow(from, until);

    const studentId = params.studentId ? assertSafeStudentId(params.studentId) : generateStudentId();

    return runFinancialTransaction(async (session) => {
      const existing = await Student.findOne({ studentId }).session(session);
      if (existing) {
        throw new ConflictError(`Student '${studentId}' already exists.`);
      }

      const last = await Student.findOne({})
        .sort({ rosterOrder: -1 })
        .select('rosterOrder')
        .session(session)
        .lean();
      const nextOrder = (last?.rosterOrder ?? -1) + 1;

      const [created] = await Student.create(
        [
          {
            studentId,
            displayName,
            status: 'ACTIVE',
            email,
            phone,
            mealEligibilityFrom: from,
            mealEligibilityUntil: until,
            rosterOrder: nextOrder,
          },
        ],
        session ? { session } : undefined
      );

      await StudentAuditEvent.create(
        [
          {
            eventId: randomUUID(),
            studentId,
            eventType: 'CREATED',
            actorRole: params.actor.role,
            actorEmail: params.actor.email,
            reason,
            before: null,
            after: pickSnapshot(created),
          },
        ],
        session ? { session } : undefined
      );

      await AuditLog.create(
        [
          {
            performedBy: params.actor._id,
            performerEmail: params.actor.email,
            action: 'CREATE',
            entityType: 'student',
            entityId: studentId,
            changesSummary: `Created student ${displayName} (${studentId}). Reason: ${reason}`,
            details: { after: pickSnapshot(created) },
          },
        ],
        session ? { session } : undefined
      );

      return created.toObject();
    });
  },

  async updateStudent(params: {
    studentId: string;
    updates: {
      displayName?: string;
      email?: string | null;
      phone?: string | null;
      mealEligibilityFrom?: string | null;
      mealEligibilityUntil?: string | null;
      rosterOrder?: number;
    };
    reason: string;
    expectedUpdatedAt?: string;
    actor: IUser;
  }) {
    const reason = String(params.reason || '').trim();
    if (!reason) throw new AppError('reason is required.', 400, 'VALIDATION_ERROR');

    return runFinancialTransaction(async (session) => {
      const student = await Student.findOne({ studentId: params.studentId }).session(session);
      if (!student) {
        throw new NotFoundError(`Student '${params.studentId}' was not found.`);
      }

      if (
        params.expectedUpdatedAt &&
        new Date(params.expectedUpdatedAt).getTime() !== student.updatedAt.getTime()
      ) {
        throw new ConflictError('Student record changed concurrently. Reload and retry.');
      }

      const before = pickSnapshot(student);

      if (params.updates.displayName !== undefined) {
        const trimmed = params.updates.displayName.trim();
        if (!trimmed) throw new AppError('displayName cannot be empty.', 400, 'VALIDATION_ERROR');
        student.displayName = trimmed;
      }
      if (params.updates.email !== undefined) {
        student.email = params.updates.email ? params.updates.email.trim().toLowerCase() : null;
      }
      if (params.updates.phone !== undefined) {
        student.phone = params.updates.phone ? params.updates.phone.trim() : null;
      }
      if (params.updates.mealEligibilityFrom !== undefined) {
        student.mealEligibilityFrom = params.updates.mealEligibilityFrom;
      }
      if (params.updates.mealEligibilityUntil !== undefined) {
        student.mealEligibilityUntil = params.updates.mealEligibilityUntil;
      }
      if (params.updates.rosterOrder !== undefined) {
        student.rosterOrder = params.updates.rosterOrder;
      }

      validateEligibilityWindow(student.mealEligibilityFrom, student.mealEligibilityUntil);
      await student.save({ session: session || undefined });

      const after = pickSnapshot(student);

      await StudentAuditEvent.create(
        [
          {
            eventId: randomUUID(),
            studentId: student.studentId,
            eventType: 'UPDATED',
            actorRole: params.actor.role,
            actorEmail: params.actor.email,
            reason,
            before,
            after,
          },
        ],
        session ? { session } : undefined
      );

      await AuditLog.create(
        [
          {
            performedBy: params.actor._id,
            performerEmail: params.actor.email,
            action: 'UPDATE',
            entityType: 'student',
            entityId: student.studentId,
            changesSummary: `Updated student ${student.displayName} (${student.studentId}). Reason: ${reason}`,
            details: { before, after },
          },
        ],
        session ? { session } : undefined
      );

      return student.toObject();
    });
  },

  async archiveStudent(params: {
    studentId: string;
    reason: string;
    disableAccount?: boolean;
    expectedUpdatedAt?: string;
    actor: IUser;
  }) {
    const reason = String(params.reason || '').trim();
    if (!reason) throw new AppError('reason is required to archive a student.', 400, 'VALIDATION_ERROR');

    return runFinancialTransaction(async (session) => {
      const student = await Student.findOne({ studentId: params.studentId }).session(session);
      if (!student) throw new NotFoundError(`Student '${params.studentId}' was not found.`);

      if (
        params.expectedUpdatedAt &&
        new Date(params.expectedUpdatedAt).getTime() !== student.updatedAt.getTime()
      ) {
        throw new ConflictError('Student record changed concurrently. Reload and retry.');
      }

      if (student.status === 'ARCHIVED') {
        return student.toObject();
      }

      const before = pickSnapshot(student);
      student.status = 'ARCHIVED';
      student.archivedAt = new Date();
      student.archivedReason = reason;
      await student.save({ session: session || undefined });

      if (params.disableAccount) {
        const linked = await User.findOne({ memberId: student.studentId }).session(session);
        if (linked && linked.role === 'member') {
          linked.status = 'suspended';
          linked.tokenVersion = (linked.tokenVersion || 0) + 1;
          linked.sessionsRevokedAt = new Date();
          await linked.save({ session: session || undefined });
        }
      }

      const after = pickSnapshot(student);

      await StudentAuditEvent.create(
        [
          {
            eventId: randomUUID(),
            studentId: student.studentId,
            eventType: 'ARCHIVED',
            actorRole: params.actor.role,
            actorEmail: params.actor.email,
            reason,
            before,
            after,
          },
        ],
        session ? { session } : undefined
      );

      await AuditLog.create(
        [
          {
            performedBy: params.actor._id,
            performerEmail: params.actor.email,
            action: 'ARCHIVE',
            entityType: 'student',
            entityId: student.studentId,
            changesSummary: `Archived student ${student.displayName} (${student.studentId}). Reason: ${reason}`,
            details: { disableAccount: Boolean(params.disableAccount), before, after },
          },
        ],
        session ? { session } : undefined
      );

      return student.toObject();
    });
  },

  async reactivateStudent(params: {
    studentId: string;
    reason: string;
    expectedUpdatedAt?: string;
    actor: IUser;
  }) {
    const reason = String(params.reason || '').trim();
    if (!reason) throw new AppError('reason is required to reactivate a student.', 400, 'VALIDATION_ERROR');

    return runFinancialTransaction(async (session) => {
      const student = await Student.findOne({ studentId: params.studentId }).session(session);
      if (!student) throw new NotFoundError(`Student '${params.studentId}' was not found.`);

      if (
        params.expectedUpdatedAt &&
        new Date(params.expectedUpdatedAt).getTime() !== student.updatedAt.getTime()
      ) {
        throw new ConflictError('Student record changed concurrently. Reload and retry.');
      }

      if (student.status === 'ACTIVE') {
        return student.toObject();
      }

      const before = pickSnapshot(student);
      student.status = 'ACTIVE';
      student.archivedAt = null;
      student.archivedReason = null;
      await student.save({ session: session || undefined });

      const after = pickSnapshot(student);

      await StudentAuditEvent.create(
        [
          {
            eventId: randomUUID(),
            studentId: student.studentId,
            eventType: 'REACTIVATED',
            actorRole: params.actor.role,
            actorEmail: params.actor.email,
            reason,
            before,
            after,
          },
        ],
        session ? { session } : undefined
      );

      await AuditLog.create(
        [
          {
            performedBy: params.actor._id,
            performerEmail: params.actor.email,
            action: 'REACTIVATE',
            entityType: 'student',
            entityId: student.studentId,
            changesSummary: `Reactivated student ${student.displayName} (${student.studentId}). Reason: ${reason}`,
            details: { before, after },
          },
        ],
        session ? { session } : undefined
      );

      return student.toObject();
    });
  },
};
