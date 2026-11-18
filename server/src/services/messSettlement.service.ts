import { randomUUID } from 'node:crypto';
import PDFDocument from 'pdfkit';
import { MessPayment, MessPaymentSettings, MonthlySettlement } from '../models/MessPayment.js';
import { MealDay } from '../models/MealDay.js';
import { IUser } from '../models/User.js';
import { studentResolver } from './studentResolver.service.js';
import { serializeMealDay } from './mealDay.service.js';
import { getPeriodType, isValidLogicalMonth } from '../utils/date.js';
import { isValidPaise, MEAL_TYPES } from '../utils/money.js';
import { AppError, ConflictError, NotFoundError } from '../utils/errors.js';

function csvSafeCell(value: unknown): string {
  const s = String(value ?? '');
  const sanitized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${sanitized.replace(/"/g, '""')}"`;
}

export function buildUpiIntent(params: {
  month: string;
  memberId: string;
  amountPaise: number;
  settings: { receiverName: string; upiId: string | null };
}) {
  const note = `MealKhata ${params.month} - ${params.memberId}`;
  if (!params.settings.upiId) {
    return { note, upiUri: null };
  }
  const query = new URLSearchParams({
    pa: params.settings.upiId,
    pn: params.settings.receiverName || 'Mess Coordinator',
    am: (params.amountPaise / 100).toFixed(2),
    cu: 'INR',
    tn: note,
  });
  return { note, upiUri: `upi://pay?${query.toString()}` };
}

export const messSettlementService = {
  async isMonthClosed(month: string): Promise<boolean> {
    if (!isValidLogicalMonth(month)) return false;
    const closed = await MonthlySettlement.findOne({ billingPeriod: month, status: 'closed' }).lean();
    return Boolean(closed);
  },

  async getPaymentSettings() {
    let settings = await MessPaymentSettings.findOne({ key: 'primary' }).lean();
    if (!settings) {
      await MessPaymentSettings.create({ key: 'primary' });
      settings = await MessPaymentSettings.findOne({ key: 'primary' }).lean();
    }
    const receiverName = settings?.receiverName ?? 'Mess Account';
    const upiId = settings?.upiId ?? null;
    const receiverMobile = settings?.receiverMobile ?? null;
    return {
      key: 'primary' as const,
      receiverName,
      upiId,
      receiverMobile,
      revision: settings?.revision ?? 0,
      configured: Boolean(upiId || receiverMobile),
    };
  },

  async updatePaymentSettings(input: { receiverName: string; upiId?: string | null; receiverMobile?: string | null }) {
    if (!input.receiverName?.trim()) throw new AppError('receiverName is required.', 400, 'VALIDATION_ERROR');
    if (!input.upiId?.trim() && !input.receiverMobile?.trim()) {
      throw new AppError('Either upiId or receiverMobile is required.', 400, 'VALIDATION_ERROR');
    }
    let settings = await MessPaymentSettings.findOne({ key: 'primary' });
    if (!settings) settings = new MessPaymentSettings({ key: 'primary' });
    settings.receiverName = input.receiverName.trim();
    settings.upiId = input.upiId ? input.upiId.trim() : null;
    settings.receiverMobile = input.receiverMobile ? input.receiverMobile.trim() : null;
    settings.revision += 1;
    await settings.save();
    return { ...settings.toObject(), configured: true };
  },

  async getMessMonthSummary(month: string) {
    if (!isValidLogicalMonth(month)) throw new AppError('Month must be YYYY-MM.', 400, 'VALIDATION_ERROR');
    const [mealDocs, payments, students, settings] = await Promise.all([
      MealDay.find({ billingPeriod: month }).lean(),
      MessPayment.find({ billingPeriod: month }).sort({ recordedAt: -1 }).lean(),
      studentResolver.listAll(),
      this.getPaymentSettings(),
    ]);

    const nameMap = new Map(students.map((s) => [s.studentId, s.displayName]));
    const memberBills: Record<string, number> = {};
    const participantIds = new Set<string>(students.map((s) => s.studentId));

    for (const day of mealDocs) {
      const serialized = await serializeMealDay(day, day.date, { allStudentsById: nameMap });
      for (const id of serialized.participantOrder) participantIds.add(id);
      for (const mealType of MEAL_TYPES) {
        const amounts = serialized.meals[mealType]?.cost?.memberAmountsPaise ?? {};
        for (const [id, amt] of Object.entries(amounts)) {
          memberBills[id] = (memberBills[id] ?? 0) + Number(amt || 0);
        }
      }
    }

    const memberPaid: Record<string, number> = {};
    for (const p of payments) {
      if (p.status !== 'recorded') continue;
      participantIds.add(p.memberId);
      memberPaid[p.memberId] = (memberPaid[p.memberId] ?? 0) + p.amountPaise;
    }

    const members: Record<
      string,
      {
        displayName: string;
        billAmountPaise: number;
        paidAmountPaise: number;
        remainingAmountPaise: number;
        overpaidAmountPaise: number;
        status: 'no_due' | 'pending' | 'partial' | 'paid' | 'overpaid';
      }
    > = {};

    let totalBillPaise = 0;
    let totalPaidPaise = 0;

    for (const id of [...participantIds].sort()) {
      const bill = memberBills[id] ?? 0;
      const paid = memberPaid[id] ?? 0;
      const remaining = Math.max(0, bill - paid);
      const overpaid = Math.max(0, paid - bill);
      totalBillPaise += bill;
      totalPaidPaise += paid;

      const status =
        bill === 0 && paid === 0
          ? 'no_due'
          : overpaid > 0
          ? 'overpaid'
          : remaining === 0
          ? 'paid'
          : paid === 0
          ? 'pending'
          : 'partial';

      members[id] = {
        displayName: nameMap.get(id) ?? id,
        billAmountPaise: bill,
        paidAmountPaise: paid,
        remainingAmountPaise: remaining,
        overpaidAmountPaise: overpaid,
        status,
      };
    }

    return {
      month,
      periodType: getPeriodType(month),
      totalBillPaise,
      totalPaidPaise,
      totalRemainingPaise: Math.max(0, totalBillPaise - totalPaidPaise),
      members,
      payments,
      settings,
    };
  },

  async preparePayment(params: { month: string; memberId: string }) {
    if (await this.isMonthClosed(params.month)) {
      throw new ConflictError('Month is closed. Reopen before preparing payments.');
    }
    const summary = await this.getMessMonthSummary(params.month);
    const member = summary.members[params.memberId];
    if (!member || member.remainingAmountPaise <= 0) {
      throw new ConflictError('No remaining mess balance due for this student.');
    }
    const intent = buildUpiIntent({
      month: params.month,
      memberId: params.memberId,
      amountPaise: member.remainingAmountPaise,
      settings: summary.settings,
    });
    return {
      month: params.month,
      memberId: params.memberId,
      remainingAmountPaise: member.remainingAmountPaise,
      settings: summary.settings,
      ...intent,
    };
  },

  async recordPayment(params: {
    month: string;
    memberId: string;
    amountPaise: number;
    method?: 'upi' | 'cash' | 'bank_transfer';
    upiReference?: string | null;
    idempotencyKey: string;
    actor: IUser;
  }) {
    if (!params.idempotencyKey?.trim()) throw new AppError('idempotencyKey is required.', 400, 'VALIDATION_ERROR');
    const existing = await MessPayment.findOne({ idempotencyKey: params.idempotencyKey }).lean();
    if (existing) return { created: false, data: existing };

    if (await this.isMonthClosed(params.month)) {
      throw new ConflictError('Month is closed. Reopen before recording payments.');
    }
    if (!isValidPaise(params.amountPaise) || params.amountPaise <= 0) {
      throw new AppError('amountPaise must be positive integer paise.', 400, 'VALIDATION_ERROR');
    }
    await studentResolver.assertKnown(params.memberId);

    const doc = await MessPayment.create({
      paymentId: `mpay_${randomUUID().slice(0, 12)}`,
      billingPeriod: params.month,
      memberId: params.memberId,
      amountPaise: params.amountPaise,
      method: params.method || 'upi',
      upiReference: params.upiReference?.trim() || null,
      idempotencyKey: params.idempotencyKey,
      status: 'recorded',
      recordedByRole: params.actor.role,
    });

    return { created: true, data: doc.toObject() };
  },

  async voidPayment(params: { paymentId: string; reason: string; actor: IUser }) {
    if (!params.reason?.trim()) throw new AppError('Void reason is required.', 400, 'VALIDATION_ERROR');
    const doc = await MessPayment.findOne({ paymentId: params.paymentId });
    if (!doc) throw new NotFoundError('Mess payment not found.');
    if (await this.isMonthClosed(doc.billingPeriod)) {
      throw new ConflictError('Month is closed. Reopen before voiding payments.');
    }
    if (doc.status === 'voided') return doc.toObject();
    doc.status = 'voided';
    doc.voidedAt = new Date();
    doc.voidedByRole = params.actor.role;
    doc.voidReason = params.reason.trim();
    await doc.save();
    return doc.toObject();
  },

  async getSettlementStatus(month: string) {
    if (!isValidLogicalMonth(month)) throw new AppError('Month must be YYYY-MM.', 400, 'VALIDATION_ERROR');
    const [active, history, summary] = await Promise.all([
      MonthlySettlement.findOne({ billingPeriod: month, status: 'closed' }).lean(),
      MonthlySettlement.find({ billingPeriod: month }).sort({ sequence: -1 }).lean(),
      this.getMessMonthSummary(month),
    ]);

    if (active) {
      return {
        month,
        state: 'closed' as const,
        canClose: false,
        canReopen: true,
        activeSettlement: active,
        history,
        blockers: [],
      };
    }

    const blockers: Array<{ type: string; memberId?: string; message: string }> = [];
    if (summary.periodType === 'future') {
      blockers.push({ type: 'future_month', message: 'Future months cannot be closed.' });
    } else if (summary.periodType === 'current') {
      blockers.push({ type: 'current_month', message: 'Current month cannot be closed until completed.' });
    }

    for (const [memberId, row] of Object.entries(summary.members)) {
      if (row.remainingAmountPaise > 0) {
        blockers.push({
          type: 'remaining_balance',
          memberId,
          message: `${row.displayName} has ₹${(row.remainingAmountPaise / 100).toFixed(2)} remaining to pay.`,
        });
      }
      if (row.overpaidAmountPaise > 0) {
        blockers.push({
          type: 'overpayment',
          memberId,
          message: `${row.displayName} is overpaid by ₹${(row.overpaidAmountPaise / 100).toFixed(2)}. Void excess payments first.`,
        });
      }
    }

    const canClose = blockers.length === 0 && summary.periodType === 'past';
    return {
      month,
      state: canClose ? ('ready_to_close' as const) : ('not_ready' as const),
      canClose,
      canReopen: false,
      activeSettlement: null,
      history,
      blockers,
    };
  },

  async closeMonth(month: string, actor: IUser) {
    const status = await this.getSettlementStatus(month);
    if (status.state === 'closed') throw new ConflictError('Month is already closed.');
    if (!status.canClose) {
      throw new ConflictError(status.blockers[0]?.message || 'Month is not ready to close.');
    }

    const summary = await this.getMessMonthSummary(month);
    const last = await MonthlySettlement.findOne({ billingPeriod: month })
      .sort({ sequence: -1 })
      .lean();
    const nextSequence = (last?.sequence ?? 0) + 1;

    const studentIds = Object.keys(summary.members);
    const doc = await MonthlySettlement.create({
      settlementId: `stl_${randomUUID().slice(0, 12)}`,
      billingPeriod: month,
      sequence: nextSequence,
      status: 'closed',
      snapshot: {
        studentIds,
        members: summary.members,
        roomTotalPaise: summary.totalBillPaise,
        roomPaidPaise: summary.totalPaidPaise,
      },
      closedByRole: actor.role,
    });

    return doc.toObject();
  },

  async reopenMonth(month: string, reason: string) {
    if (!reason?.trim()) throw new AppError('A reason is required to reopen a closed month.', 400, 'VALIDATION_ERROR');
    const active = await MonthlySettlement.findOne({ billingPeriod: month, status: 'closed' });
    if (!active) throw new NotFoundError('No active closed settlement found for this month.');
    active.status = 'reopened';
    active.reopenedAt = new Date();
    active.reopenReason = reason.trim();
    await active.save();
    return active.toObject();
  },

  generateSettlementCsv(settlement: any): string {
    const headers = ['Student ID', 'Display Name', 'Bill (INR)', 'Paid (INR)', 'Remaining (INR)'];
    const rows = [headers.map(csvSafeCell).join(',')];
    for (const id of settlement.snapshot?.studentIds ?? []) {
      const m = settlement.snapshot.members[id];
      rows.push(
        [
          id,
          m.displayName,
          (m.billAmountPaise / 100).toFixed(2),
          (m.paidAmountPaise / 100).toFixed(2),
          (m.remainingAmountPaise / 100).toFixed(2),
        ]
          .map(csvSafeCell)
          .join(',')
      );
    }
    return rows.join('\n');
  },

  generateSettlementPdf(settlement: any): Promise<Buffer> {
    return new Promise((resolve) => {
      const doc = new PDFDocument({ size: 'A4', margin: 50 });
      const chunks: Buffer[] = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));

      doc.fontSize(18).text(`Monthly Settlement Statement (${settlement.billingPeriod})`, { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(10).text(`Settlement #${settlement.sequence} | ID: ${settlement.settlementId} | Status: ${settlement.status}`);
      doc.moveDown();

      for (const id of settlement.snapshot?.studentIds ?? []) {
        const m = settlement.snapshot.members[id];
        doc
          .fontSize(11)
          .text(
            `${m.displayName} (${id}): Bill ₹${(m.billAmountPaise / 100).toFixed(2)} | Paid ₹${(m.paidAmountPaise / 100).toFixed(2)} | Remaining ₹${(m.remainingAmountPaise / 100).toFixed(2)}`
          );
      }

      doc.moveDown();
      doc
        .fontSize(12)
        .text(
          `Total Mess Bill: ₹${((settlement.snapshot?.roomTotalPaise ?? 0) / 100).toFixed(2)} | Total Paid: ₹${((settlement.snapshot?.roomPaidPaise ?? 0) / 100).toFixed(2)}`
        );
      doc.end();
    });
  },
};
