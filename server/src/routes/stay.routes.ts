import { Router, Request, Response, NextFunction } from 'express';
import {
  requireAuthenticatedUser,
  requireAdminOrAbove,
  requireSuperAdmin,
  csrfOriginProtection,
} from '../middleware/auth.middleware.js';
import { stayService } from '../services/stay.service.js';
import { HostelClearance, HostelStay } from '../models/HostelStay.js';
import { studentResolver } from '../services/studentResolver.service.js';
import { assertSafeStudentId } from '../utils/studentId.js';
import { broadcastDomainEvent } from '../socket.js';

const router = Router();

router.get('/me', requireAuthenticatedUser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rawId = req.user!.role === 'member' ? req.user!.memberId : String(req.query.memberId || '');
    const memberId = assertSafeStudentId(rawId);
    const data = await stayService.getMemberStayOverview(memberId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/me/checkout-request', csrfOriginProtection, requireAuthenticatedUser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rawId = req.user!.role === 'member' ? req.user!.memberId : String(req.body?.memberId || '');
    const memberId = assertSafeStudentId(rawId);
    const overview = await stayService.getMemberStayOverview(memberId);
    if (!overview.stay) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'No active stay found.' } });
      return;
    }
    const updated = await stayService.requestCheckout({
      stayId: overview.stay.stayId,
      preferredLeaveDate: String(req.body?.preferredLeaveDate || ''),
      reason: req.body?.reason,
      actor: req.user!,
    });
    broadcastDomainEvent('stay:updated', { stayId: overview.stay.stayId });
    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/', requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await stayService.listStays({
      memberId: typeof req.query.memberId === 'string' ? req.query.memberId : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
    });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const created = await stayService.createStay({ ...req.body, actor: req.user! });
    broadcastDomainEvent('stay:updated', { type: 'create' });
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

router.get('/:stayId/deposit', requireAuthenticatedUser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const stay = await HostelStay.findOne({ stayId: String(req.params.stayId) }).lean();
    if (!stay) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Stay not found.' } });
      return;
    }
    if (req.user!.role === 'member' && req.user!.memberId !== stay.memberId) {
      res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Cannot access another student deposit.' } });
      return;
    }
    res.status(200).json({ success: true, data: await stayService.getDepositSummary(stay.stayId) });
  } catch (err) {
    next(err);
  }
});

router.post('/:stayId/deposit/transactions', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tx = await stayService.recordDepositTransaction({
      ...req.body,
      stayId: String(req.params.stayId),
      actor: req.user!,
    });
    broadcastDomainEvent('deposit:updated', { stayId: String(req.params.stayId) });
    res.status(201).json({ success: true, data: tx });
  } catch (err) {
    next(err);
  }
});

router.post('/:stayId/transfers', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updated = await stayService.transferRoom({
      ...req.body,
      stayId: String(req.params.stayId),
      actor: req.user!,
    });
    broadcastDomainEvent('stay:updated', { stayId: String(req.params.stayId), type: 'transfer' });
    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/:stayId/checkout-review', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await stayService.initiateCheckoutReview(String(req.params.stayId), req.user!);
    broadcastDomainEvent('stay:updated', { stayId: String(req.params.stayId), type: 'review' });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/:stayId/cancel-checkout', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await stayService.cancelCheckoutRequest(String(req.params.stayId), req.body?.reason, req.user!);
    broadcastDomainEvent('stay:updated', { stayId: String(req.params.stayId), type: 'cancel' });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/:stayId/finalize-checkout', csrfOriginProtection, requireAuthenticatedUser, requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await stayService.finalizeCheckout({
      ...req.body,
      stayId: String(req.params.stayId),
      actor: req.user!,
    });
    broadcastDomainEvent('stay:updated', { stayId: String(req.params.stayId), type: 'finalize' });
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.get('/:stayId/clearances/:clearanceId.pdf', requireAuthenticatedUser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const clearance = await HostelClearance.findOne({
      stayId: String(req.params.stayId),
      clearanceId: String(req.params.clearanceId),
    }).lean();
    if (!clearance) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Clearance not found.' } });
      return;
    }
    if (req.user!.role === 'member' && req.user!.memberId !== clearance.memberId) {
      res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Forbidden.' } });
      return;
    }
    const student = await studentResolver.assertKnown(clearance.memberId).catch(() => null);
    const pdfBuffer = await stayService.generateClearancePdf(clearance, student?.displayName ?? clearance.memberId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Clearance-${clearance.memberId}-${clearance.sequence}.pdf"`);
    res.status(200).send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

export const stayRoutes = router;
