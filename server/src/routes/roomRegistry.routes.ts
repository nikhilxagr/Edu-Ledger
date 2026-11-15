import { Router, Request, Response, NextFunction } from 'express';
import {
  requireAuthenticatedUser,
  requireAdminOrAbove,
  requireSuperAdmin,
  csrfOriginProtection,
} from '../middleware/auth.middleware.js';
import { roomRegistryService } from '../services/roomRegistry.service.js';
import { RoomPayment } from '../models/RoomRegistry.js';
import { assertSafeStudentId } from '../utils/studentId.js';
import { broadcastDomainEvent } from '../socket.js';

const router = Router();

// Member personal room fee overview
router.get('/me', requireAuthenticatedUser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const targetMemberId =
      req.user!.role === 'member' ? req.user!.memberId : String(req.query.memberId || '');
    const memberId = assertSafeStudentId(targetMemberId);
    const month = typeof req.query.month === 'string' ? req.query.month : null;
    const data = await roomRegistryService.getMemberOverview(memberId, month);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/summary/:month', requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await roomRegistryService.getMonthlySummary(String(req.params.month));
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// Rooms
router.get('/rooms', requireAuthenticatedUser, requireAdminOrAbove, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(200).json({ success: true, data: await roomRegistryService.getRooms() });
  } catch (err) {
    next(err);
  }
});

router.post('/rooms', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const room = await roomRegistryService.createRoom({ ...req.body, actor: req.user! });
    broadcastDomainEvent('room-fees:updated', { type: 'room' });
    res.status(201).json({ success: true, data: room });
  } catch (err) {
    next(err);
  }
});

router.patch('/rooms/:roomId', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const room = await roomRegistryService.updateRoom(String(req.params.roomId), req.body || {});
    broadcastDomainEvent('room-fees:updated', { type: 'room' });
    res.status(200).json({ success: true, data: room });
  } catch (err) {
    next(err);
  }
});

// Assignments
router.get('/assignments', requireAuthenticatedUser, requireAdminOrAbove, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(200).json({ success: true, data: await roomRegistryService.getAllAssignments() });
  } catch (err) {
    next(err);
  }
});

router.post('/assignments', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const created = await roomRegistryService.assignMemberToRoom({ ...req.body, actor: req.user! });
    broadcastDomainEvent('room-fees:updated', { type: 'assignment' });
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

// Fee plans
router.get('/plans/:memberId', requireAuthenticatedUser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const memberId = assertSafeStudentId(String(req.params.memberId));
    if (req.user!.role === 'member' && req.user!.memberId !== memberId) {
      res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Cannot inspect another member fee plan.' } });
      return;
    }
    res.status(200).json({ success: true, data: await roomRegistryService.getFeePlansForMember(memberId) });
  } catch (err) {
    next(err);
  }
});

router.post('/plans', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const created = await roomRegistryService.createFeePlan({ ...req.body, actor: req.user! });
    broadcastDomainEvent('room-fees:updated', { type: 'plan' });
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

// Charges
router.post('/charges/preview', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(200).json({ success: true, data: await roomRegistryService.previewCharges(String(req.body?.month || '')) });
  } catch (err) {
    next(err);
  }
});

router.post('/charges/issue', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await roomRegistryService.issueCharges(String(req.body?.month || ''), req.user!);
    broadcastDomainEvent('room-fees:updated', { month: String(req.body?.month || '') });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/charges/:chargeId/adjustments', csrfOriginProtection, requireAuthenticatedUser, requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const adjusted = await roomRegistryService.adjustCharge({
      chargeId: String(req.params.chargeId),
      amountPaise: req.body?.amountPaise,
      reason: req.body?.reason,
      actor: req.user!,
    });
    broadcastDomainEvent('room-fees:updated', { chargeId: String(req.params.chargeId) });
    res.status(200).json({ success: true, data: adjusted });
  } catch (err) {
    next(err);
  }
});

router.post('/charges/:chargeId/cancel', csrfOriginProtection, requireAuthenticatedUser, requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const cancelled = await roomRegistryService.cancelCharge({
      chargeId: String(req.params.chargeId),
      reason: req.body?.reason,
      actor: req.user!,
    });
    broadcastDomainEvent('room-fees:updated', { chargeId: String(req.params.chargeId) });
    res.status(200).json({ success: true, data: cancelled });
  } catch (err) {
    next(err);
  }
});

// Payments
router.get('/payments', requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const month = typeof req.query.month === 'string' ? req.query.month : undefined;
    const filter = month ? { month } : {};
    const payments = await RoomPayment.find(filter).sort({ recordedAt: -1 }).limit(100).lean();
    res.status(200).json({ success: true, data: payments });
  } catch (err) {
    next(err);
  }
});

router.post('/payments', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payment = await roomRegistryService.recordPayment({ ...req.body, actor: req.user! });
    broadcastDomainEvent('room-fees:updated', { type: 'payment' });
    broadcastDomainEvent('payment:updated', { domain: 'room' });
    res.status(201).json({ success: true, data: payment });
  } catch (err) {
    next(err);
  }
});

router.post('/payments/:roomPaymentId/void', csrfOriginProtection, requireAuthenticatedUser, requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const voided = await roomRegistryService.voidPayment({
      roomPaymentId: String(req.params.roomPaymentId),
      reason: req.body?.reason,
      actor: req.user!,
    });
    broadcastDomainEvent('room-fees:updated', { type: 'payment_void' });
    broadcastDomainEvent('payment:updated', { domain: 'room' });
    res.status(200).json({ success: true, data: voided });
  } catch (err) {
    next(err);
  }
});

// Settings
router.get('/settings', requireAuthenticatedUser, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(200).json({ success: true, data: await roomRegistryService.getPaymentSettings() });
  } catch (err) {
    next(err);
  }
});

router.put('/settings', csrfOriginProtection, requireAuthenticatedUser, requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updated = await roomRegistryService.updatePaymentSettings({ ...req.body, actor: req.user! });
    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

export const roomRegistryRoutes = router;
