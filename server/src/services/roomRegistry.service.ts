import { randomUUID } from 'node:crypto';
import {
  Room,
  RoomAssignment,
  RoomFeePlan,
  RoomCharge,
  RoomPayment,
  RoomPaymentSettings,
  IRoomCharge,
} from '../models/RoomRegistry.js';
import { AuditLog } from '../models/AuditLog.js';
import { IUser } from '../models/User.js';
import { studentResolver } from './studentResolver.service.js';
import { assertOperationalFinancialDate, getMonthScope } from './systemSettings.service.js';
import { runFinancialTransaction } from '../utils/financialTransaction.js';
import { APP_TIMEZONE, getLogicalDateInTimeZone, getPreviousLogicalMonth, isValidLogicalMonth } from '../utils/date.js';
import { isValidPaise } from '../utils/money.js';
import { AppError, ConflictError, NotFoundError } from '../utils/errors.js';

export function computeNetChargePaise(charge: Pick<IRoomCharge, 'baseAmountPaise' | 'adjustments' | 'status'>): number {
  if (charge.status === 'cancelled') return 0;
  const adjSum = (charge.adjustments ?? []).reduce((sum, a) => sum + a.amountPaise, 0);
  return Math.max(0, charge.baseAmountPaise + adjSum);
}

function assignmentActiveInMonth(a: { effectiveFromMonth: string; effectiveUntilMonth: string | null }, month: string): boolean {
  return a.effectiveFromMonth <= month && (a.effectiveUntilMonth === null || month <= a.effectiveUntilMonth);
}

function feePlanActiveInMonth(p: { effectiveFromMonth: string; effectiveUntilMonth: string | null }, month: string): boolean {
  return p.effectiveFromMonth <= month && (p.effectiveUntilMonth === null || month <= p.effectiveUntilMonth);
}

export const roomRegistryService = {
  async getRooms() {
    return Room.find({}).sort({ roomNumber: 1 }).lean();
  },

  async createRoom(params: { roomNumber: string; roomLabel?: string; capacity?: number; actor: IUser }) {
    const roomNumber = String(params.roomNumber || '').trim();
    if (!roomNumber) throw new AppError('roomNumber is required.', 400, 'VALIDATION_ERROR');
    const capacity = params.capacity ?? 2;
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10) {
      throw new AppError('capacity must be 1..10.', 400, 'VALIDATION_ERROR');
    }
    const existing = await Room.findOne({ roomNumber });
    if (existing) throw new ConflictError(`Room '${roomNumber}' already exists.`);
    const room = await Room.create({
      roomId: `room_${randomUUID().slice(0, 8)}`,
      roomNumber,
      roomLabel: params.roomLabel?.trim() || '',
      capacity,
      active: true,
    });
    return room.toObject();
  },

  async updateRoom(roomId: string, updates: { roomNumber?: string; roomLabel?: string; capacity?: number; active?: boolean }) {
    const room = await Room.findOne({ roomId });
    if (!room) throw new NotFoundError('Room not found.');
    if (updates.roomNumber !== undefined) room.roomNumber = updates.roomNumber.trim();
    if (updates.roomLabel !== undefined) room.roomLabel = updates.roomLabel.trim();
    if (updates.capacity !== undefined) room.capacity = updates.capacity;
    if (updates.active !== undefined) room.active = updates.active;
    await room.save();
    return room.toObject();
  },

  async getAllAssignments() {
    return RoomAssignment.find({}).sort({ effectiveFromMonth: -1, createdAt: -1 }).lean();
  },

  async assignMemberToRoom(params: {
    memberId: string;
    roomId: string;
    effectiveFromMonth: string;
    effectiveUntilMonth?: string | null;
    actor: IUser;
  }) {
    await studentResolver.assertKnown(params.memberId);
    const room = await Room.findOne({ roomId: params.roomId }).lean();
    if (!room || !room.active) throw new NotFoundError('Active room not found.');
    if (!isValidLogicalMonth(params.effectiveFromMonth)) {
      throw new AppError('effectiveFromMonth must be YYYY-MM.', 400, 'VALIDATION_ERROR');
    }

    return runFinancialTransaction(async (session) => {
      // Close any open prior assignment for this student
      const openPrev = await RoomAssignment.findOne({
        memberId: params.memberId,
        effectiveUntilMonth: null,
      }).session(session);
      if (openPrev && openPrev.effectiveFromMonth < params.effectiveFromMonth) {
        openPrev.effectiveUntilMonth = getPreviousLogicalMonth(params.effectiveFromMonth);
        await openPrev.save({ session: session || undefined });
      }

      // Check room capacity for target effectiveFromMonth
      const allForRoom = await RoomAssignment.find({ roomId: params.roomId }).session(session).lean();
      const activeCount = allForRoom.filter(
        (a) => a.memberId !== params.memberId && assignmentActiveInMonth(a, params.effectiveFromMonth)
      ).length;
      if (activeCount >= room.capacity) {
        throw new ConflictError(`Room ${room.roomNumber} is already at full capacity (${room.capacity}).`);
      }

      const [created] = await RoomAssignment.create(
        [
          {
            assignmentId: `assign_${randomUUID().slice(0, 12)}`,
            memberId: params.memberId,
            roomId: params.roomId,
            effectiveFromMonth: params.effectiveFromMonth,
            effectiveUntilMonth: params.effectiveUntilMonth ?? null,
            createdByRole: params.actor.role,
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
            entityType: 'room_assignment',
            entityId: created.assignmentId,
            changesSummary: `Assigned ${params.memberId} to Room ${room.roomNumber} effective ${params.effectiveFromMonth}.`,
          },
        ],
        session ? { session } : undefined
      );

      return created.toObject();
    });
  },

  async getFeePlansForMember(memberId: string) {
    return RoomFeePlan.find({ memberId }).sort({ effectiveFromMonth: -1, createdAt: -1 }).lean();
  },

  async createFeePlan(params: {
    memberId: string;
    amountPaise: number;
    effectiveFromMonth: string;
    effectiveUntilMonth?: string | null;
    dueDay?: number;
    reason?: string;
    actor: IUser;
  }) {
    await studentResolver.assertKnown(params.memberId);
    if (!isValidPaise(params.amountPaise)) {
      throw new AppError('amountPaise must be non-negative integer paise.', 400, 'VALIDATION_ERROR');
    }
    if (!isValidLogicalMonth(params.effectiveFromMonth)) {
      throw new AppError('effectiveFromMonth must be YYYY-MM.', 400, 'VALIDATION_ERROR');
    }

    return runFinancialTransaction(async (session) => {
      const openPrev = await RoomFeePlan.findOne({
        memberId: params.memberId,
        effectiveUntilMonth: null,
      }).session(session);
      if (openPrev && openPrev.effectiveFromMonth < params.effectiveFromMonth) {
        openPrev.effectiveUntilMonth = getPreviousLogicalMonth(params.effectiveFromMonth);
        await openPrev.save({ session: session || undefined });
      }

      const [plan] = await RoomFeePlan.create(
        [
          {
            feePlanId: `plan_${randomUUID().slice(0, 12)}`,
            memberId: params.memberId,
            amountPaise: params.amountPaise,
            effectiveFromMonth: params.effectiveFromMonth,
            effectiveUntilMonth: params.effectiveUntilMonth ?? null,
            dueDay: params.dueDay ?? 5,
            reason: params.reason?.trim() || 'Individual room fee plan',
            createdByRole: params.actor.role,
          },
        ],
        session ? { session } : undefined
      );

      return plan.toObject();
    });
  },

  async previewCharges(month: string) {
    if (!isValidLogicalMonth(month)) throw new AppError('Month must be YYYY-MM.', 400, 'VALIDATION_ERROR');
    await getMonthScope(month);

    const [students, rooms, assignments, plans, existingCharges] = await Promise.all([
      studentResolver.listAll(),
      Room.find({}).lean(),
      RoomAssignment.find({}).lean(),
      RoomFeePlan.find({}).lean(),
      RoomCharge.find({ month }).lean(),
    ]);

    const roomMap = new Map(rooms.map((r) => [r.roomId, r]));
    const existingByMember = new Map(existingCharges.map((c) => [c.memberId, c]));

    const items = [];
    for (const student of students) {
      if (student.status !== 'ACTIVE') continue;
      const existing = existingByMember.get(student.studentId);
      const assignment = assignments.find(
        (a) => a.memberId === student.studentId && assignmentActiveInMonth(a, month)
      );
      const plan = plans.find(
        (p) => p.memberId === student.studentId && feePlanActiveInMonth(p, month)
      );
      if (!assignment || !plan) continue;
      const room = roomMap.get(assignment.roomId);
      items.push({
        memberId: student.studentId,
        displayName: student.displayName,
        roomId: assignment.roomId,
        roomNumber: room?.roomNumber ?? 'Unknown',
        feePlanId: plan.feePlanId,
        amountPaise: plan.amountPaise,
        dueDate: `${month}-${String(plan.dueDay).padStart(2, '0')}`,
        alreadyIssued: Boolean(existing),
        existingStatus: existing?.status ?? null,
      });
    }

    return { month, items };
  },

  async issueCharges(month: string, actor: IUser) {
    const preview = await this.previewCharges(month);
    const created: any[] = [];
    const skipped: string[] = [];

    await runFinancialTransaction(async (session) => {
      for (const item of preview.items) {
        if (item.alreadyIssued) {
          skipped.push(item.memberId);
          continue;
        }
        const [charge] = await RoomCharge.create(
          [
            {
              chargeId: `rchg_${randomUUID().slice(0, 12)}`,
              memberId: item.memberId,
              roomId: item.roomId,
              roomNumber: item.roomNumber,
              month,
              feePlanId: item.feePlanId,
              baseAmountPaise: item.amountPaise,
              dueDate: item.dueDate,
              status: 'issued',
              issuedByRole: actor.role,
            },
          ],
          session ? { session } : undefined
        );
        created.push(charge.toObject());
      }
    });

    return { month, issuedCount: created.length, skippedMembers: skipped, charges: created };
  },

  async adjustCharge(params: { chargeId: string; amountPaise: number; reason: string; actor: IUser }) {
    if (!Number.isSafeInteger(params.amountPaise) || params.amountPaise === 0) {
      throw new AppError('Adjustment amountPaise must be a non-zero integer.', 400, 'VALIDATION_ERROR');
    }
    if (!params.reason?.trim()) throw new AppError('Reason is required.', 400, 'VALIDATION_ERROR');
    const charge = await RoomCharge.findOne({ chargeId: params.chargeId });
    if (!charge) throw new NotFoundError('Room charge not found.');
    if (charge.status === 'cancelled') throw new ConflictError('Cannot adjust a cancelled room charge.');

    charge.adjustments.push({
      adjustmentId: `radj_${randomUUID().slice(0, 8)}`,
      amountPaise: params.amountPaise,
      reason: params.reason.trim(),
      createdAt: new Date(),
      createdByRole: params.actor.role,
    });
    await charge.save();
    return charge.toObject();
  },

  async cancelCharge(params: { chargeId: string; reason: string; actor: IUser }) {
    if (!params.reason?.trim()) throw new AppError('Reason is required to cancel.', 400, 'VALIDATION_ERROR');
    const charge = await RoomCharge.findOne({ chargeId: params.chargeId });
    if (!charge) throw new NotFoundError('Room charge not found.');
    const paidSum = await RoomPayment.aggregate([
      { $match: { chargeId: charge.chargeId, status: 'verified' } },
      { $group: { _id: null, total: { $sum: '$amountPaise' } } },
    ]);
    if ((paidSum[0]?.total ?? 0) > 0) {
      throw new ConflictError('Void verified room payments before cancelling this charge.');
    }
    charge.status = 'cancelled';
    charge.cancelledAt = new Date();
    charge.cancelReason = params.reason.trim();
    await charge.save();
    return charge.toObject();
  },

  async recordPayment(params: {
    chargeId: string;
    memberId: string;
    month: string;
    amountPaise: number;
    method: 'upi' | 'cash' | 'bank_transfer' | 'other';
    reference?: string | null;
    idempotencyKey: string;
    actor: IUser;
  }) {
    if (!params.idempotencyKey?.trim()) {
      throw new AppError('idempotencyKey is required.', 400, 'VALIDATION_ERROR');
    }
    const existing = await RoomPayment.findOne({ idempotencyKey: params.idempotencyKey }).lean();
    if (existing) return existing;

    if (!isValidPaise(params.amountPaise) || params.amountPaise <= 0) {
      throw new AppError('amountPaise must be positive integer paise.', 400, 'VALIDATION_ERROR');
    }

    const today = getLogicalDateInTimeZone(new Date(), APP_TIMEZONE);
    await assertOperationalFinancialDate(today);

    return runFinancialTransaction(async (session) => {
      const charge = await RoomCharge.findOne({
        chargeId: params.chargeId,
        memberId: params.memberId,
        month: params.month,
      }).session(session);
      if (!charge || charge.status === 'cancelled') {
        throw new NotFoundError('Active room charge not found for this member and month.');
      }

      const netCharge = computeNetChargePaise(charge);
      const existingPayments = await RoomPayment.find({
        chargeId: charge.chargeId,
        status: 'verified',
      }).session(session);
      const alreadyPaid = existingPayments.reduce((s, p) => s + p.amountPaise, 0);

      if (alreadyPaid + params.amountPaise > netCharge) {
        throw new ConflictError(
          `Payment of ₹${(params.amountPaise / 100).toFixed(2)} exceeds remaining due of ₹${((netCharge - alreadyPaid) / 100).toFixed(2)}.`
        );
      }

      const [payment] = await RoomPayment.create(
        [
          {
            roomPaymentId: `rpay_${randomUUID().slice(0, 12)}`,
            chargeId: charge.chargeId,
            memberId: params.memberId,
            month: params.month,
            amountPaise: params.amountPaise,
            method: params.method,
            reference: params.reference?.trim() || null,
            idempotencyKey: params.idempotencyKey,
            status: 'verified',
            recordedByRole: params.actor.role,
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
            entityType: 'room_payment',
            entityId: payment.roomPaymentId,
            changesSummary: `Recorded ₹${(params.amountPaise / 100).toFixed(2)} room payment for ${params.memberId} (${params.month}).`,
          },
        ],
        session ? { session } : undefined
      );

      return payment.toObject();
    });
  },

  async voidPayment(params: { roomPaymentId: string; reason: string; actor: IUser }) {
    if (!params.reason?.trim()) throw new AppError('A void reason is required.', 400, 'VALIDATION_ERROR');
    const payment = await RoomPayment.findOne({ roomPaymentId: params.roomPaymentId });
    if (!payment) throw new NotFoundError('Room payment not found.');
    if (payment.status === 'voided') return payment.toObject();

    payment.status = 'voided';
    payment.voidedAt = new Date();
    payment.voidedByRole = params.actor.role;
    payment.voidReason = params.reason.trim();
    await payment.save();
    return payment.toObject();
  },

  async getMonthlySummary(month: string) {
    if (!isValidLogicalMonth(month)) throw new AppError('Month must be YYYY-MM.', 400, 'VALIDATION_ERROR');
    const [charges, payments, students, settings] = await Promise.all([
      RoomCharge.find({ month }).lean(),
      RoomPayment.find({ month, status: 'verified' }).lean(),
      studentResolver.listAll(),
      this.getPaymentSettings(),
    ]);

    const nameMap = new Map(students.map((s) => [s.studentId, s.displayName]));
    const paidByCharge = new Map<string, number>();
    for (const p of payments) {
      paidByCharge.set(p.chargeId, (paidByCharge.get(p.chargeId) ?? 0) + p.amountPaise);
    }

    let totalIssuedPaise = 0;
    let totalPaidPaise = 0;
    const rows = charges.map((c) => {
      const netPaise = computeNetChargePaise(c);
      const paidPaise = paidByCharge.get(c.chargeId) ?? 0;
      const remainingPaise = Math.max(0, netPaise - paidPaise);
      if (c.status === 'issued') {
        totalIssuedPaise += netPaise;
        totalPaidPaise += paidPaise;
      }
      return {
        ...c,
        displayName: nameMap.get(c.memberId) ?? c.memberId,
        netAmountPaise: netPaise,
        paidAmountPaise: paidPaise,
        remainingAmountPaise: remainingPaise,
        derivedStatus:
          c.status === 'cancelled'
            ? 'cancelled'
            : paidPaise === 0
            ? 'due'
            : paidPaise < netPaise
            ? 'partial'
            : paidPaise === netPaise
            ? 'paid'
            : 'overpaid',
      };
    });

    return {
      month,
      totalIssuedPaise,
      totalPaidPaise,
      totalRemainingPaise: Math.max(0, totalIssuedPaise - totalPaidPaise),
      charges: rows,
      settings,
    };
  },

  async getMemberOverview(memberId: string, targetMonth?: string | null) {
    const [charges, payments, assignments, plans, rooms, settings] = await Promise.all([
      RoomCharge.find({ memberId }).sort({ month: -1 }).lean(),
      RoomPayment.find({ memberId }).sort({ recordedAt: -1 }).lean(),
      RoomAssignment.find({ memberId }).sort({ effectiveFromMonth: -1 }).lean(),
      RoomFeePlan.find({ memberId }).sort({ effectiveFromMonth: -1 }).lean(),
      Room.find({}).lean(),
      this.getPaymentSettings(),
    ]);

    const roomMap = new Map(rooms.map((r) => [r.roomId, r]));
    const activeMonth = targetMonth || getLogicalDateInTimeZone(new Date(), APP_TIMEZONE).slice(0, 7);
    const currentChargeDoc = charges.find((c) => c.month === activeMonth && c.status === 'issued') ?? null;

    const paidByCharge = new Map<string, number>();
    for (const p of payments) {
      if (p.status === 'verified') {
        paidByCharge.set(p.chargeId, (paidByCharge.get(p.chargeId) ?? 0) + p.amountPaise);
      }
    }

    const history = charges.map((c) => {
      const netAmountPaise = computeNetChargePaise(c);
      const paidAmountPaise = paidByCharge.get(c.chargeId) ?? 0;
      return {
        ...c,
        netAmountPaise,
        paidAmountPaise,
        remainingAmountPaise: Math.max(0, netAmountPaise - paidAmountPaise),
      };
    });

    const currentAssignment = assignments.find((a) => assignmentActiveInMonth(a, activeMonth)) ?? null;
    const currentPlan = plans.find((p) => feePlanActiveInMonth(p, activeMonth)) ?? null;
    const currentRoom = currentAssignment ? roomMap.get(currentAssignment.roomId) ?? null : null;
    const currentCharge = currentChargeDoc ? history.find((h) => h.chargeId === currentChargeDoc.chargeId) ?? null : null;

    let upiUri: string | null = null;
    if (settings.upiId && currentCharge && currentCharge.remainingAmountPaise > 0) {
      const q = new URLSearchParams({
        pa: settings.upiId,
        pn: settings.recipientName,
        am: (currentCharge.remainingAmountPaise / 100).toFixed(2),
        cu: 'INR',
        tn: `Room Fee ${activeMonth} - ${memberId}`,
      });
      upiUri = `upi://pay?${q.toString()}`;
    }

    return {
      memberId,
      month: activeMonth,
      currentRoom,
      currentAssignment,
      currentPlan,
      currentCharge,
      upiUri,
      history,
      payments,
      settings,
    };
  },

  async getPaymentSettings() {
    let settings = await RoomPaymentSettings.findOne({ key: 'singleton' }).lean();
    if (!settings) {
      await RoomPaymentSettings.create({ key: 'singleton' });
      settings = await RoomPaymentSettings.findOne({ key: 'singleton' }).lean();
    }
    return {
      key: 'singleton' as const,
      recipientMode: settings?.recipientMode ?? ('hostel_owner' as const),
      recipientName: settings?.recipientName ?? 'Hostel Warden / Owner',
      upiId: settings?.upiId ?? null,
      receiverMobile: settings?.receiverMobile ?? null,
      instructions: settings?.instructions ?? '',
      updatedByRole: settings?.updatedByRole ?? 'super_admin',
    };
  },

  async updatePaymentSettings(input: {
    recipientMode?: 'hostel_owner' | 'admin_collector';
    recipientName?: string;
    upiId?: string | null;
    receiverMobile?: string | null;
    instructions?: string;
    actor: IUser;
  }) {
    let settings = await RoomPaymentSettings.findOne({ key: 'singleton' });
    if (!settings) {
      settings = new RoomPaymentSettings({ key: 'singleton' });
    }
    if (input.recipientMode !== undefined) settings.recipientMode = input.recipientMode;
    if (input.recipientName !== undefined) settings.recipientName = input.recipientName.trim();
    if (input.upiId !== undefined) settings.upiId = input.upiId ? input.upiId.trim() : null;
    if (input.receiverMobile !== undefined) settings.receiverMobile = input.receiverMobile ? input.receiverMobile.trim() : null;
    if (input.instructions !== undefined) settings.instructions = input.instructions.trim();
    settings.updatedByRole = input.actor.role;
    await settings.save();
    return settings.toObject();
  },
};
