import { randomUUID } from 'node:crypto';
import {
  ExpenseReimbursement,
  SharedExpense,
  SHARED_EXPENSE_CATEGORIES,
  SharedExpenseCategory,
  SplitType,
} from '../models/SharedExpense.js';
import { AuditLog } from '../models/AuditLog.js';
import { IUser } from '../models/User.js';
import { calculateExpenseSplit } from './expenseSplit.service.js';
import { studentResolver } from './studentResolver.service.js';
import { assertOperationalFinancialDate } from './systemSettings.service.js';
import { runFinancialTransaction } from '../utils/financialTransaction.js';
import { isValidLogicalDate, isValidLogicalMonth } from '../utils/date.js';
import { isValidPaise } from '../utils/money.js';
import { AppError, ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';

function isMemberInvolved(expense: any, memberId: string | null | undefined): boolean {
  if (!memberId) return false;
  if (expense.paidByMemberId === memberId) return true;
  return (expense.allocations ?? []).some((a: any) => a.memberId === memberId);
}

export const sharedExpenseService = {
  async previewExpense(params: {
    amountPaise: number;
    paidByMemberId: string;
    splitType: SplitType;
    participants?: string[];
    customAllocations?: Array<{ memberId: string; amountPaise: number }>;
  }) {
    await studentResolver.assertKnown(params.paidByMemberId);
    for (const id of params.participants ?? []) {
      await studentResolver.assertKnown(id);
    }
    for (const alloc of params.customAllocations ?? []) {
      await studentResolver.assertKnown(alloc.memberId);
    }
    return calculateExpenseSplit(params);
  },

  async createExpense(params: {
    date: string;
    title: string;
    category: SharedExpenseCategory;
    description?: string;
    amountPaise: number;
    paidByMemberId: string;
    splitType: SplitType;
    participants?: string[];
    customAllocations?: Array<{ memberId: string; amountPaise: number }>;
    idempotencyKey?: string | null;
    actor: IUser;
  }) {
    if (!isValidLogicalDate(params.date)) {
      throw new AppError('date must use YYYY-MM-DD format.', 400, 'VALIDATION_ERROR');
    }
    if (!SHARED_EXPENSE_CATEGORIES.includes(params.category)) {
      throw new AppError(`Invalid expense category '${params.category}'.`, 400, 'VALIDATION_ERROR');
    }
    if (!params.title?.trim()) {
      throw new AppError('title is required.', 400, 'VALIDATION_ERROR');
    }

    await assertOperationalFinancialDate(params.date);

    if (params.idempotencyKey) {
      const existing = await SharedExpense.findOne({ idempotencyKey: params.idempotencyKey }).lean();
      if (existing) return existing;
    }

    const split = await this.previewExpense({
      amountPaise: params.amountPaise,
      paidByMemberId: params.paidByMemberId,
      splitType: params.splitType,
      participants: params.participants,
      customAllocations: params.customAllocations,
    });

    const billingPeriod = params.date.slice(0, 7);
    const expense = await SharedExpense.create({
      expenseId: `exp_${randomUUID().slice(0, 12)}`,
      date: params.date,
      billingPeriod,
      title: params.title.trim(),
      category: params.category,
      description: params.description?.trim() || '',
      amountPaise: split.amountPaise,
      paidByMemberId: params.paidByMemberId,
      splitType: split.splitType,
      allocations: split.allocations,
      status: 'recorded',
      idempotencyKey: params.idempotencyKey || null,
      recordedByRole: params.actor.role,
    });

    await AuditLog.create({
      performedBy: params.actor._id,
      performerEmail: params.actor.email,
      action: 'CREATE',
      entityType: 'outside_expense',
      entityId: expense.expenseId,
      changesSummary: `Recorded shared expense '${expense.title}' ₹${(expense.amountPaise / 100).toFixed(2)} paid by ${expense.paidByMemberId} (${expense.splitType}).`,
    });

    return expense.toObject();
  },

  async listExpensesByMonth(
    month: string,
    options: { actorRole: string; actorMemberId?: string | null; category?: string | null; status?: string | null }
  ) {
    if (!isValidLogicalMonth(month)) throw new AppError('Invalid month format (YYYY-MM).', 400, 'VALIDATION_ERROR');
    const filter: Record<string, any> = { billingPeriod: month };
    if (options.category) filter.category = options.category;
    if (options.status) filter.status = options.status;

    const [expenses, reimbursements] = await Promise.all([
      SharedExpense.find(filter).sort({ date: -1, createdAt: -1 }).lean(),
      ExpenseReimbursement.find({ billingPeriod: month, status: 'recorded' }).lean(),
    ]);

    const filtered =
      options.actorRole === 'member'
        ? expenses.filter((e) => isMemberInvolved(e, options.actorMemberId))
        : expenses;

    const reimbByExpense = new Map<string, number>();
    for (const r of reimbursements) {
      reimbByExpense.set(r.expenseId, (reimbByExpense.get(r.expenseId) ?? 0) + r.amountPaise);
    }

    return filtered.map((e) => ({
      ...e,
      reimbursedTotalPaise: reimbByExpense.get(e.expenseId) ?? 0,
    }));
  },

  async getExpenseById(expenseId: string, options: { actorRole: string; actorMemberId?: string | null }) {
    const expense = await SharedExpense.findOne({ expenseId }).lean();
    if (!expense) throw new NotFoundError('Shared expense not found.');
    if (options.actorRole === 'member' && !isMemberInvolved(expense, options.actorMemberId)) {
      throw new ForbiddenError('You do not have permission to view this expense.');
    }
    const reimbursements = await ExpenseReimbursement.find({ expenseId }).sort({ recordedAt: -1 }).lean();
    return { ...expense, reimbursements };
  },

  async getHouseholdSummary(month: string) {
    if (!isValidLogicalMonth(month)) throw new AppError('Invalid month format (YYYY-MM).', 400, 'VALIDATION_ERROR');
    const [expenses, reimbursements, students] = await Promise.all([
      SharedExpense.find({ billingPeriod: month, status: 'recorded' }).lean(),
      ExpenseReimbursement.find({ billingPeriod: month, status: 'recorded' }).lean(),
      studentResolver.listAll(),
    ]);

    const memberIds = new Set<string>(students.map((s) => s.studentId));
    for (const e of expenses) {
      memberIds.add(e.paidByMemberId);
      for (const a of e.allocations) memberIds.add(a.memberId);
    }

    const byCategory: Record<string, number> = Object.fromEntries(
      SHARED_EXPENSE_CATEGORIES.map((c) => [c, 0])
    );
    const memberStats: Record<string, { paidPaise: number; spendingSharePaise: number; owedToOthersPaise: number; owedToMePaise: number }> =
      Object.fromEntries(
        [...memberIds].map((id) => [
          id,
          { paidPaise: 0, spendingSharePaise: 0, owedToOthersPaise: 0, owedToMePaise: 0 },
        ])
      );

    let totalExpensesPaise = 0;
    for (const e of expenses) {
      totalExpensesPaise += e.amountPaise;
      byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amountPaise;
      if (memberStats[e.paidByMemberId]) memberStats[e.paidByMemberId].paidPaise += e.amountPaise;
      for (const a of e.allocations) {
        if (memberStats[a.memberId]) {
          memberStats[a.memberId].spendingSharePaise += a.amountPaise;
          if (a.memberId !== e.paidByMemberId) {
            memberStats[a.memberId].owedToOthersPaise += a.amountPaise;
            memberStats[e.paidByMemberId].owedToMePaise += a.amountPaise;
          }
        }
      }
    }

    let totalReimbursedPaise = 0;
    for (const r of reimbursements) {
      totalReimbursedPaise += r.amountPaise;
      if (memberStats[r.fromMemberId]) {
        memberStats[r.fromMemberId].owedToOthersPaise = Math.max(
          0,
          memberStats[r.fromMemberId].owedToOthersPaise - r.amountPaise
        );
      }
      if (memberStats[r.toMemberId]) {
        memberStats[r.toMemberId].owedToMePaise = Math.max(
          0,
          memberStats[r.toMemberId].owedToMePaise - r.amountPaise
        );
      }
    }

    const pendingReimbursementsPaise = Object.values(memberStats).reduce(
      (sum, m) => sum + m.owedToOthersPaise,
      0
    );

    return {
      month,
      totalExpensesPaise,
      totalReimbursedPaise,
      pendingReimbursementsPaise,
      expenseCount: expenses.length,
      byCategory,
      members: memberStats,
    };
  },

  async voidExpense(expenseId: string, params: { reason: string; actor: IUser }) {
    if (!params.reason?.trim()) throw new AppError('Void reason is required.', 400, 'VALIDATION_ERROR');
    return runFinancialTransaction(async (session) => {
      const expense = await SharedExpense.findOne({ expenseId }).session(session);
      if (!expense) throw new NotFoundError('Shared expense not found.');
      if (expense.status === 'voided') return expense.toObject();

      const activeReimbCount = await ExpenseReimbursement.countDocuments({
        expenseId,
        status: 'recorded',
      }).session(session);

      if (activeReimbCount > 0) {
        throw new ConflictError(
          'Cannot void expense while active reimbursements exist. Void all reimbursements for this expense first.'
        );
      }

      expense.status = 'voided';
      expense.voidedAt = new Date();
      expense.voidedByRole = params.actor.role;
      expense.voidReason = params.reason.trim();
      expense.revision += 1;
      await expense.save({ session: session || undefined });

      await AuditLog.create(
        [
          {
            performedBy: params.actor._id,
            performerEmail: params.actor.email,
            action: 'VOID',
            entityType: 'outside_expense',
            entityId: expense.expenseId,
            changesSummary: `Voided shared expense '${expense.title}'. Reason: ${params.reason}`,
          },
        ],
        session ? { session } : undefined
      );

      return expense.toObject();
    });
  },

  async recordReimbursement(params: {
    expenseId: string;
    fromMemberId: string;
    amountPaise: number;
    method: 'upi' | 'cash' | 'bank_transfer' | 'other';
    reference?: string | null;
    idempotencyKey: string;
    actor: IUser;
  }) {
    if (!params.idempotencyKey?.trim()) throw new AppError('idempotencyKey is required.', 400, 'VALIDATION_ERROR');
    const existing = await ExpenseReimbursement.findOne({ idempotencyKey: params.idempotencyKey }).lean();
    if (existing) return existing;

    if (!isValidPaise(params.amountPaise) || params.amountPaise <= 0) {
      throw new AppError('amountPaise must be positive integer paise.', 400, 'VALIDATION_ERROR');
    }

    return runFinancialTransaction(async (session) => {
      const expense = await SharedExpense.findOne({ expenseId: params.expenseId }).session(session);
      if (!expense || expense.status === 'voided') {
        throw new NotFoundError('Active shared expense not found.');
      }
      if (params.fromMemberId === expense.paidByMemberId) {
        throw new AppError('A member cannot reimburse themselves.', 400, 'VALIDATION_ERROR');
      }

      const obligation = expense.allocations.find((a) => a.memberId === params.fromMemberId);
      if (!obligation || obligation.amountPaise <= 0) {
        throw new ConflictError(`Member '${params.fromMemberId}' does not owe anything on this expense.`);
      }

      const prevReimbs = await ExpenseReimbursement.find({
        expenseId: expense.expenseId,
        fromMemberId: params.fromMemberId,
        status: 'recorded',
      }).session(session);
      const alreadyReimbursed = prevReimbs.reduce((s, r) => s + r.amountPaise, 0);

      if (alreadyReimbursed + params.amountPaise > obligation.amountPaise) {
        throw new ConflictError(
          `Reimbursement exceeds remaining owed share (remaining: ₹${((obligation.amountPaise - alreadyReimbursed) / 100).toFixed(2)}).`
        );
      }

      const [reimb] = await ExpenseReimbursement.create(
        [
          {
            reimbursementId: `reimb_${randomUUID().slice(0, 12)}`,
            expenseId: expense.expenseId,
            billingPeriod: expense.billingPeriod,
            fromMemberId: params.fromMemberId,
            toMemberId: expense.paidByMemberId,
            amountPaise: params.amountPaise,
            method: params.method || 'upi',
            reference: params.reference?.trim() || null,
            idempotencyKey: params.idempotencyKey,
            status: 'recorded',
            recordedByRole: params.actor.role,
          },
        ],
        session ? { session } : undefined
      );

      return reimb.toObject();
    });
  },

  async voidReimbursement(reimbursementId: string, params: { reason: string; actor: IUser }) {
    if (!params.reason?.trim()) throw new AppError('Void reason is required.', 400, 'VALIDATION_ERROR');
    const doc = await ExpenseReimbursement.findOne({ reimbursementId });
    if (!doc) throw new NotFoundError('Reimbursement record not found.');
    if (doc.status === 'voided') return doc.toObject();

    doc.status = 'voided';
    doc.voidedAt = new Date();
    doc.voidedByRole = params.actor.role;
    doc.voidReason = params.reason.trim();
    await doc.save();
    return doc.toObject();
  },
};
