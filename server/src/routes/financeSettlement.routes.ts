import { Router, Request, Response, NextFunction } from 'express';
import {
  requireAuthenticatedUser,
  requireAdminOrAbove,
  requireMemberOrAbove,
  requireSuperAdmin,
  csrfOriginProtection,
} from '../middleware/auth.middleware.js';
import { getLogicalMonthInTimeZone } from '../utils/date.js';
import { messSettlementService } from '../services/messSettlement.service.js';
import { unifiedFinanceService } from '../services/unifiedFinance.service.js';
import { assertSafeStudentId } from '../utils/studentId.js';
import { broadcastDomainEvent } from '../socket.js';

export const messPaymentRoutes = Router();

messPaymentRoutes.get('/summary/:month', requireAuthenticatedUser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const isAdmin = req.user?.role === 'admin' || req.user?.role === 'super_admin';
    const targetMonth = isAdmin ? String(req.params.month) : getLogicalMonthInTimeZone();
    res.status(200).json({ success: true, data: await messSettlementService.getMessMonthSummary(targetMonth) });
  } catch (err) {
    next(err);
  }
});

messPaymentRoutes.get('/settings', requireAuthenticatedUser, requireAdminOrAbove, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(200).json({ success: true, data: await messSettlementService.getPaymentSettings() });
  } catch (err) {
    next(err);
  }
});

messPaymentRoutes.put('/settings', csrfOriginProtection, requireAuthenticatedUser, requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(200).json({ success: true, data: await messSettlementService.updatePaymentSettings(req.body || {}) });
  } catch (err) {
    next(err);
  }
});

messPaymentRoutes.post('/prepare', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rawId = req.user!.role === 'member' ? req.user!.memberId : String(req.body?.memberId || '');
    const memberId = assertSafeStudentId(rawId);
    const data = await messSettlementService.preparePayment({ month: String(req.body?.month || ''), memberId });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

messPaymentRoutes.post('/', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rawId = req.user!.role === 'member' ? req.user!.memberId : String(req.body?.memberId || '');
    const memberId = assertSafeStudentId(rawId);
    const result = await messSettlementService.recordPayment({
      ...req.body,
      memberId,
      actor: req.user!,
    });
    broadcastDomainEvent('payment:updated', { domain: 'mess', month: req.body?.month });
    res.status(result.created ? 201 : 200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

messPaymentRoutes.post('/:paymentId/void', csrfOriginProtection, requireAuthenticatedUser, requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await messSettlementService.voidPayment({
      paymentId: String(req.params.paymentId),
      reason: req.body?.reason,
      actor: req.user!,
    });
    broadcastDomainEvent('payment:updated', { domain: 'mess', voided: true });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

export const settlementRoutes = Router();

settlementRoutes.get('/:month', requireAuthenticatedUser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(200).json({ success: true, data: await messSettlementService.getSettlementStatus(String(req.params.month)) });
  } catch (err) {
    next(err);
  }
});

settlementRoutes.post('/:month/close', csrfOriginProtection, requireAuthenticatedUser, requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await messSettlementService.closeMonth(String(req.params.month), req.user!);
    broadcastDomainEvent('settlement:updated', { month: String(req.params.month), status: 'closed' });
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

settlementRoutes.post('/:month/reopen', csrfOriginProtection, requireAuthenticatedUser, requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await messSettlementService.reopenMonth(String(req.params.month), req.body?.reason);
    broadcastDomainEvent('settlement:updated', { month: String(req.params.month), status: 'reopened' });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

settlementRoutes.get('/:month/statement.csv', requireAuthenticatedUser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = await messSettlementService.getSettlementStatus(String(req.params.month));
    if (!status.activeSettlement) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Settlement statement is only available for closed months.' } });
      return;
    }
    const csv = messSettlementService.generateSettlementCsv(status.activeSettlement);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="Settlement-${req.params.month}.csv"`);
    res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
});

settlementRoutes.get('/:month/statement.pdf', requireAuthenticatedUser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = await messSettlementService.getSettlementStatus(String(req.params.month));
    if (!status.activeSettlement) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Settlement statement is only available for closed months.' } });
      return;
    }
    const pdf = await messSettlementService.generateSettlementPdf(status.activeSettlement);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Settlement-${req.params.month}.pdf"`);
    res.status(200).send(pdf);
  } catch (err) {
    next(err);
  }
});

export const unifiedFinanceRoutes = Router();

unifiedFinanceRoutes.get('/overview/:month', requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(200).json({ success: true, data: await unifiedFinanceService.getHouseholdFinancialOverview(String(req.params.month)) });
  } catch (err) {
    next(err);
  }
});

unifiedFinanceRoutes.get('/me/:month', requireAuthenticatedUser, requireMemberOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rawId = req.user!.role === 'member' ? req.user!.memberId : String(req.query.memberId || '');
    const memberId = assertSafeStudentId(rawId);
    res.status(200).json({ success: true, data: await unifiedFinanceService.getMemberFinancialOverview(memberId, String(req.params.month)) });
  } catch (err) {
    next(err);
  }
});
