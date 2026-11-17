import { randomUUID } from 'node:crypto';
import PDFDocument from 'pdfkit';
import {
  HostelStay,
  HostelDepositAccount,
  HostelDepositTransaction,
  HostelClearance,
} from '../models/HostelStay.js';
import { Room } from '../models/RoomRegistry.js';
import { IUser } from '../models/User.js';
import { studentResolver } from './studentResolver.service.js';
import { roomRegistryService } from './roomRegistry.service.js';
import { runFinancialTransaction } from '../utils/financialTransaction.js';
import { isValidLogicalDate } from '../utils/date.js';
import { isValidPaise } from '../utils/money.js';
import { AppError, ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';

export const stayService = {
  async listStays(filter: { memberId?: string; status?: string } = {}) {
    const query: Record<string, any> = {};
    if (filter.memberId) query.memberId = filter.memberId;
    if (filter.status) query.status = filter.status;
    return HostelStay.find(query).sort({ joinedOn: -1, createdAt: -1 }).lean();
  },

  async createStay(params: {
    memberId: string;
    joinedOn: string;
    initialRoomId: string;
    expectedDepositPaise?: number;
    monthlyFeePaise?: number;
    actor: IUser;
  }) {
    await studentResolver.assertKnown(params.memberId);
    if (!isValidLogicalDate(params.joinedOn)) {
      throw new AppError('joinedOn must be YYYY-MM-DD.', 400, 'VALIDATION_ERROR');
    }
    const room = await Room.findOne({ roomId: params.initialRoomId }).lean();
    if (!room || !room.active) throw new NotFoundError('Selected room does not exist or is inactive.');

    const expectedDeposit = params.expectedDepositPaise ?? 0;
    if (!isValidPaise(expectedDeposit)) {
      throw new AppError('expectedDepositPaise must be non-negative integer paise.', 400, 'VALIDATION_ERROR');
    }

    const activeStay = await HostelStay.findOne({
      memberId: params.memberId,
      status: { $in: ['ACTIVE', 'CHECKOUT_REQUESTED', 'CHECKOUT_PENDING'] },
    }).lean();
    if (activeStay) {
      throw new ConflictError(`Student '${params.memberId}' already has an active hostel stay.`);
    }

    const joinedMonth = params.joinedOn.slice(0, 7);
    await roomRegistryService.assignMemberToRoom({
      memberId: params.memberId,
      roomId: params.initialRoomId,
      effectiveFromMonth: joinedMonth,
      actor: params.actor,
    });

    if (params.monthlyFeePaise !== undefined) {
      await roomRegistryService.createFeePlan({
        memberId: params.memberId,
        amountPaise: params.monthlyFeePaise,
        effectiveFromMonth: joinedMonth,
        reason: 'Initial stay admission fee plan',
        actor: params.actor,
      });
    }

    return runFinancialTransaction(async (session) => {
      const stayId = `stay_${randomUUID().slice(0, 12)}`;
      const [stay] = await HostelStay.create(
        [
          {
            stayId,
            memberId: params.memberId,
            joinedOn: params.joinedOn,
            status: 'ACTIVE',
            initialRoomId: params.initialRoomId,
            currentRoomId: params.initialRoomId,
            auditTrail: [
              {
                event: 'ADMITTED',
                timestamp: new Date(),
                actorRole: params.actor.role,
                note: `Admitted to room ${room.roomNumber} on ${params.joinedOn}`,
              },
            ],
          },
        ],
        session ? { session } : undefined
      );

      await HostelDepositAccount.create(
        [
          {
            stayId,
            memberId: params.memberId,
            required: expectedDeposit > 0,
            expectedDepositPaise: expectedDeposit,
            status: expectedDeposit > 0 ? 'OPEN' : 'NOT_REQUIRED',
          },
        ],
        session ? { session } : undefined
      );

      return stay.toObject();
    });
  },

  async getMemberStayOverview(memberId: string) {
    const stays = await HostelStay.find({ memberId }).sort({ joinedOn: -1 }).lean();
    const active = stays.find((s) => ['ACTIVE', 'CHECKOUT_REQUESTED', 'CHECKOUT_PENDING'].includes(s.status)) ?? null;
    const targetStay = active ?? stays[0] ?? null;
    if (!targetStay) {
      return { memberId, configured: false, isActive: false, stay: null, deposit: null, clearances: [] };
    }
    const [deposit, clearances, roomOverview] = await Promise.all([
      this.getDepositSummary(targetStay.stayId),
      HostelClearance.find({ stayId: targetStay.stayId }).sort({ sequence: -1 }).lean(),
      roomRegistryService.getMemberOverview(memberId),
    ]);
    return {
      memberId,
      configured: true,
      isActive: Boolean(active),
      stay: targetStay,
      deposit,
      clearances,
      currentRoom: roomOverview.currentRoom,
      currentPlan: roomOverview.currentPlan,
    };
  },

  async transferRoom(params: { stayId: string; newRoomId: string; effectiveDate: string; newMonthlyRatePaise?: number; reason: string; actor: IUser }) {
    const stay = await HostelStay.findOne({ stayId: params.stayId });
    if (!stay) throw new NotFoundError('Stay not found.');
    if (stay.status === 'CHECKED_OUT' || stay.status === 'CANCELLED') {
      throw new ConflictError('Cannot transfer room on a closed stay.');
    }
    if (!isValidLogicalDate(params.effectiveDate)) {
      throw new AppError('effectiveDate must be YYYY-MM-DD.', 400, 'VALIDATION_ERROR');
    }

    const effectiveMonth = params.effectiveDate.slice(0, 7);
    await roomRegistryService.assignMemberToRoom({
      memberId: stay.memberId,
      roomId: params.newRoomId,
      effectiveFromMonth: effectiveMonth,
      actor: params.actor,
    });
    if (params.newMonthlyRatePaise !== undefined) {
      await roomRegistryService.createFeePlan({
        memberId: stay.memberId,
        amountPaise: params.newMonthlyRatePaise,
        effectiveFromMonth: effectiveMonth,
        reason: params.reason || 'Room transfer rate update',
        actor: params.actor,
      });
    }

    stay.currentRoomId = params.newRoomId;
    stay.revision += 1;
    stay.auditTrail.push({
      event: 'ROOM_TRANSFERRED',
      timestamp: new Date(),
      actorRole: params.actor.role,
      note: params.reason || `Transferred to ${params.newRoomId} effective ${params.effectiveDate}`,
    });
    await stay.save();
    return stay.toObject();
  },

  async requestCheckout(params: { stayId: string; preferredLeaveDate: string; reason?: string; actor: IUser }) {
    const stay = await HostelStay.findOne({ stayId: params.stayId });
    if (!stay) throw new NotFoundError('Stay not found.');
    if (stay.status !== 'ACTIVE') throw new ConflictError('Only ACTIVE stays can request checkout.');
    if (!isValidLogicalDate(params.preferredLeaveDate)) {
      throw new AppError('preferredLeaveDate must be YYYY-MM-DD.', 400, 'VALIDATION_ERROR');
    }
    stay.status = 'CHECKOUT_REQUESTED';
    stay.expectedLeaveOn = params.preferredLeaveDate;
    stay.revision += 1;
    stay.auditTrail.push({
      event: 'CHECKOUT_REQUESTED',
      timestamp: new Date(),
      actorRole: params.actor.role,
      note: params.reason || `Requested leave date ${params.preferredLeaveDate}`,
    });
    await stay.save();
    return stay.toObject();
  },

  async initiateCheckoutReview(stayId: string, actor: IUser) {
    const stay = await HostelStay.findOne({ stayId });
    if (!stay) throw new NotFoundError('Stay not found.');
    if (!['ACTIVE', 'CHECKOUT_REQUESTED'].includes(stay.status)) {
      throw new ConflictError('Stay cannot enter checkout review from current status.');
    }
    stay.status = 'CHECKOUT_PENDING';
    stay.revision += 1;
    stay.auditTrail.push({
      event: 'CHECKOUT_PENDING',
      timestamp: new Date(),
      actorRole: actor.role,
      note: 'Initiated administrative checkout review',
    });
    await stay.save();
    return stay.toObject();
  },

  async cancelCheckoutRequest(stayId: string, reason: string, actor: IUser) {
    const stay = await HostelStay.findOne({ stayId });
    if (!stay) throw new NotFoundError('Stay not found.');
    if (!['CHECKOUT_REQUESTED', 'CHECKOUT_PENDING'].includes(stay.status)) {
      throw new ConflictError('No active checkout request to cancel.');
    }
    stay.status = 'ACTIVE';
    stay.expectedLeaveOn = null;
    stay.revision += 1;
    stay.auditTrail.push({
      event: 'CHECKOUT_CANCELLED',
      timestamp: new Date(),
      actorRole: actor.role,
      note: reason || 'Checkout request cancelled',
    });
    await stay.save();
    return stay.toObject();
  },

  async finalizeCheckout(params: { stayId: string; actualLeftOn: string; allowWithDues?: boolean; exceptionReason?: string; actor: IUser }) {
    if (!isValidLogicalDate(params.actualLeftOn)) {
      throw new AppError('actualLeftOn must be YYYY-MM-DD.', 400, 'VALIDATION_ERROR');
    }

    return runFinancialTransaction(async (session) => {
      const stay = await HostelStay.findOne({ stayId: params.stayId }).session(session);
      if (!stay) throw new NotFoundError('Stay not found.');
      if (stay.status === 'CHECKED_OUT' || stay.status === 'CANCELLED') {
        throw new ConflictError('Stay is already closed.');
      }

      const depositSummary = await this.getDepositSummary(stay.stayId);
      const roomOverview = await roomRegistryService.getMemberOverview(stay.memberId);
      const roomRemaining = roomOverview.history.reduce((s, c) => s + c.remainingAmountPaise, 0);
      const hasOutstandingDues = roomRemaining > 0 || depositSummary.heldPaise > 0;

      if (hasOutstandingDues && !params.allowWithDues) {
        throw new ConflictError(
          `Cannot finalize checkout: remaining room dues (₹${(roomRemaining / 100).toFixed(2)}) or unsettled deposit (₹${(depositSummary.heldPaise / 100).toFixed(2)}) exist.`
        );
      }
      if (hasOutstandingDues && !params.exceptionReason?.trim()) {
        throw new AppError('An exceptionReason is required when finalizing checkout with dues/held deposit.', 400, 'VALIDATION_ERROR');
      }

      stay.status = 'CHECKED_OUT';
      stay.actualLeftOn = params.actualLeftOn;
      stay.revision += 1;
      stay.auditTrail.push({
        event: 'CHECKED_OUT',
        timestamp: new Date(),
        actorRole: params.actor.role,
        note: params.exceptionReason?.trim() || `Checked out on ${params.actualLeftOn}`,
      });
      await stay.save({ session: session || undefined });

      const lastClearance = await HostelClearance.findOne({ stayId: stay.stayId })
        .sort({ sequence: -1 })
        .session(session)
        .lean();
      const nextSequence = (lastClearance?.sequence ?? 0) + 1;

      const [clearance] = await HostelClearance.create(
        [
          {
            clearanceId: `clr_${randomUUID().slice(0, 12)}`,
            stayId: stay.stayId,
            memberId: stay.memberId,
            sequence: nextSequence,
            clearanceStatus: hasOutstandingDues ? 'OUTSTANDING_DUES' : 'NO_DUES',
            validityStatus: 'ACTIVE',
            summarySnapshot: {
              joinedOn: stay.joinedOn,
              actualLeftOn: params.actualLeftOn,
              roomRemainingPaise: roomRemaining,
              depositHeldPaise: depositSummary.heldPaise,
              exceptionReason: params.exceptionReason?.trim() || null,
            },
            issuedByRole: params.actor.role,
          },
        ],
        session ? { session } : undefined
      );

      return { stay: stay.toObject(), clearance: clearance.toObject() };
    });
  },

  async getDepositSummary(stayId: string) {
    const account = await HostelDepositAccount.findOne({ stayId }).lean();
    if (!account) throw new NotFoundError('Deposit account not found.');
    const transactions = await HostelDepositTransaction.find({ stayId }).sort({ recordedAt: -1 }).lean();

    let receivedPaise = 0;
    let refundedPaise = 0;
    let deductedPaise = 0;
    for (const tx of transactions) {
      if (tx.status !== 'recorded') continue;
      if (tx.type === 'RECEIVED') receivedPaise += tx.amountPaise;
      if (tx.type === 'REFUNDED') refundedPaise += tx.amountPaise;
      if (tx.type === 'DEDUCTED') deductedPaise += tx.amountPaise;
    }
    const heldPaise = Math.max(0, receivedPaise - refundedPaise - deductedPaise);

    return {
      ...account,
      receivedPaise,
      refundedPaise,
      deductedPaise,
      heldPaise,
      transactions,
    };
  },

  async recordDepositTransaction(params: {
    stayId: string;
    type: 'RECEIVED' | 'REFUNDED' | 'DEDUCTED';
    amountPaise: number;
    method?: 'upi' | 'cash' | 'bank_transfer' | 'adjustment';
    reference?: string | null;
    reason: string;
    idempotencyKey: string;
    actor: IUser;
  }) {
    if (!params.idempotencyKey?.trim()) throw new AppError('idempotencyKey is required.', 400, 'VALIDATION_ERROR');
    const existing = await HostelDepositTransaction.findOne({ idempotencyKey: params.idempotencyKey }).lean();
    if (existing) return existing;

    if ((params.type === 'REFUNDED' || params.type === 'DEDUCTED') && params.actor.role !== 'super_admin') {
      throw new ForbiddenError('Only Super Admin can record deposit refunds or deductions.');
    }
    if (!isValidPaise(params.amountPaise) || params.amountPaise <= 0) {
      throw new AppError('amountPaise must be positive integer paise.', 400, 'VALIDATION_ERROR');
    }
    if (!params.reason?.trim()) throw new AppError('reason is required.', 400, 'VALIDATION_ERROR');

    const summary = await this.getDepositSummary(params.stayId);
    if ((params.type === 'REFUNDED' || params.type === 'DEDUCTED') && params.amountPaise > summary.heldPaise) {
      throw new ConflictError(
        `Amount exceeds currently held security deposit (₹${(summary.heldPaise / 100).toFixed(2)}).`
      );
    }

    const tx = await HostelDepositTransaction.create({
      depositTransactionId: `dtx_${randomUUID().slice(0, 12)}`,
      stayId: params.stayId,
      memberId: summary.memberId,
      type: params.type,
      amountPaise: params.amountPaise,
      method: params.method || 'upi',
      reference: params.reference?.trim() || null,
      reason: params.reason.trim(),
      idempotencyKey: params.idempotencyKey,
      status: 'recorded',
      recordedByRole: params.actor.role,
    });

    return tx.toObject();
  },

  generateClearancePdf(clearance: any, studentDisplayName: string): Promise<Buffer> {
    return new Promise((resolve) => {
      const doc = new PDFDocument({ size: 'A4', margin: 50 });
      const chunks: Buffer[] = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));

      doc.fontSize(20).text('Student Spend Tracker — Hostel Clearance Certificate', { align: 'center' });
      doc.moveDown();
      doc.fontSize(12).text(`Clearance ID: ${clearance.clearanceId}`);
      doc.text(`Student: ${studentDisplayName} (${clearance.memberId})`);
      doc.text(`Stay ID: ${clearance.stayId}`);
      doc.text(`Status: ${clearance.clearanceStatus} (${clearance.validityStatus})`);
      doc.text(`Issued At: ${new Date(clearance.issuedAt).toISOString()}`);
      doc.moveDown();
      doc.text(`Joined On: ${clearance.summarySnapshot?.joinedOn}`);
      doc.text(`Checked Out On: ${clearance.summarySnapshot?.actualLeftOn}`);
      doc.text(`Remaining Room Dues: INR ${((clearance.summarySnapshot?.roomRemainingPaise || 0) / 100).toFixed(2)}`);
      doc.text(`Held Deposit Balance: INR ${((clearance.summarySnapshot?.depositHeldPaise || 0) / 100).toFixed(2)}`);
      doc.end();
    });
  },
};
