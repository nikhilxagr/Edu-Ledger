import { Router, Request, Response, NextFunction } from 'express';
import {
  requireAuthenticatedUser,
  requireAdminOrAbove,
  requireMemberOrAbove,
  requireSuperAdmin,
  csrfOriginProtection,
} from '../middleware/auth.middleware.js';
import { sharedExpenseService } from '../services/sharedExpense.service.js';
import { ExpenseReimbursement } from '../models/SharedExpense.js';
import { getLogicalDateInTimeZone } from '../utils/date.js';
import { broadcastDomainEvent } from '../socket.js';

const router = Router();

router.post('/preview', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await sharedExpenseService.previewExpense(req.body || {});
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const idempotencyKey = req.body?.idempotencyKey || (req.headers['x-idempotency-key'] as string | undefined) || null;
    const data = await sharedExpenseService.createExpense({
      ...req.body,
      idempotencyKey,
      actor: req.user!,
    });
    broadcastDomainEvent('expenses:updated', { type: 'create' });
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/', requireAuthenticatedUser, requireMemberOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const month = typeof req.query.month === 'string'
      ? req.query.month
      : getLogicalDateInTimeZone().slice(0, 7);
    const data = await sharedExpenseService.listExpensesByMonth(month, {
      actorRole: req.user!.role,
      actorMemberId: req.user!.memberId ?? null,
      category: typeof req.query.category === 'string' ? req.query.category : null,
      status: typeof req.query.status === 'string' ? req.query.status : null,
    });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/summary/:month', requireAuthenticatedUser, requireMemberOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const summary = await sharedExpenseService.getHouseholdSummary(String(req.params.month));
    if (req.user!.role === 'member' && req.user!.memberId) {
      const m = summary.members[req.user!.memberId] ?? {
        paidPaise: 0,
        spendingSharePaise: 0,
        owedToOthersPaise: 0,
        owedToMePaise: 0,
      };
      res.status(200).json({ success: true, data: { month: summary.month, memberId: req.user!.memberId, ...m } });
      return;
    }
    res.status(200).json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
});

router.get('/reimbursements', requireAuthenticatedUser, requireMemberOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const month = typeof req.query.month === 'string'
      ? req.query.month
      : getLogicalDateInTimeZone().slice(0, 7);
    const filter: Record<string, any> = { billingPeriod: month };
    if (req.query.includeVoided !== 'true') filter.status = 'recorded';
    if (req.user!.role === 'member' && req.user!.memberId) {
      filter.$or = [{ fromMemberId: req.user!.memberId }, { toMemberId: req.user!.memberId }];
    }
    const list = await ExpenseReimbursement.find(filter).sort({ recordedAt: -1 }).lean();
    res.status(200).json({ success: true, data: list });
  } catch (err) {
    next(err);
  }
});

router.get('/:expenseId', requireAuthenticatedUser, requireMemberOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await sharedExpenseService.getExpenseById(String(req.params.expenseId), {
      actorRole: req.user!.role,
      actorMemberId: req.user!.memberId ?? null,
    });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/:expenseId/void', csrfOriginProtection, requireAuthenticatedUser, requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await sharedExpenseService.voidExpense(String(req.params.expenseId), {
      reason: req.body?.reason,
      actor: req.user!,
    });
    broadcastDomainEvent('expenses:updated', { type: 'void' });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/:expenseId/reimbursements', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const idempotencyKey = req.body?.idempotencyKey || (req.headers['x-idempotency-key'] as string | undefined);
    const data = await sharedExpenseService.recordReimbursement({
      expenseId: String(req.params.expenseId),
      fromMemberId: String(req.body?.fromMemberId || ''),
      amountPaise: req.body?.amountPaise,
      method: req.body?.method || 'upi',
      reference: req.body?.reference,
      idempotencyKey: String(idempotencyKey || ''),
      actor: req.user!,
    });
    broadcastDomainEvent('expenses:updated', { type: 'reimbursement' });
    broadcastDomainEvent('payment:updated', { domain: 'expenses' });
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/reimbursements/:reimbursementId/void', csrfOriginProtection, requireAuthenticatedUser, requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await sharedExpenseService.voidReimbursement(String(req.params.reimbursementId), {
      reason: req.body?.reason,
      actor: req.user!,
    });
    broadcastDomainEvent('expenses:updated', { type: 'reimbursement_void' });
    broadcastDomainEvent('payment:updated', { domain: 'expenses' });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

export const sharedExpenseRoutes = router;
