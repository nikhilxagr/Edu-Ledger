import { Router, Request, Response, NextFunction } from 'express';
import {
  requireAuthenticatedUser,
  requireAdminOrAbove,
  requireMemberOrAbove,
  attachOptionalUser,
  csrfOriginProtection,
} from '../middleware/auth.middleware.js';
import { mealDayService } from '../services/mealDay.service.js';
import { MealDay } from '../models/MealDay.js';
import { MEAL_TYPES } from '../utils/money.js';
import { MealType } from '../types/index.js';
import { AppError } from '../utils/errors.js';
import { getLogicalMonthInTimeZone } from '../utils/date.js';
import { broadcastDomainEvent } from '../socket.js';

const router = Router();

function isAdminUser(req: Request): boolean {
  return req.user?.role === 'admin' || req.user?.role === 'super_admin';
}

function assertMealType(value: string): MealType {
  if (!MEAL_TYPES.includes(value as MealType)) {
    throw new AppError(`Invalid mealType '${value}'. Expected breakfast, lunch, snacks, or dinner.`, 400, 'VALIDATION_ERROR');
  }
  return value as MealType;
}

router.get('/today', attachOptionalUser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await mealDayService.getToday(req.user ?? null);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/calendar/:month', attachOptionalUser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const requestedMonth = String(req.params.month);
    const targetMonth = isAdminUser(req) ? requestedMonth : getLogicalMonthInTimeZone();
    const data = await mealDayService.getMonthCalendar(targetMonth, req.user ?? null);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/:date/history', requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doc = await MealDay.findOne({ date: String(req.params.date) }).lean();
    res.status(200).json({ success: true, data: doc?.changes ?? [] });
  } catch (err) {
    next(err);
  }
});

router.get('/:date', attachOptionalUser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dateStr = String(req.params.date);
    if (!isAdminUser(req) && dateStr.slice(0, 7) !== getLogicalMonthInTimeZone()) {
      throw new AppError('Public view is restricted to the current month.', 403, 'FORBIDDEN');
    }
    const data = await mealDayService.getDay(dateStr, req.user ?? null);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.patch('/:date', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { mealType, memberId, status, expectedRevision } = req.body || {};
    if (status !== 'taking' && status !== 'skip') {
      throw new AppError("status must be 'taking' or 'skip'.", 400, 'VALIDATION_ERROR');
    }
    const result = await mealDayService.changeStatus({
      date: String(req.params.date),
      mealType: assertMealType(String(mealType)),
      memberId: String(memberId),
      status,
      expectedRevision,
      actor: req.user!,
    });
    broadcastDomainEvent('meal:updated', { date: String(req.params.date), mealType });
    res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

router.put('/:date/:mealType/allocation', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await mealDayService.setAllocation({
      date: String(req.params.date),
      mealType: assertMealType(String(req.params.mealType)),
      allocation: req.body,
      expectedRevision: req.body?.expectedRevision,
      actor: req.user!,
    });
    broadcastDomainEvent('meal:updated', { date: String(req.params.date), mealType: req.params.mealType });
    res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

router.delete('/:date/:mealType/allocation', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await mealDayService.clearAllocation({
      date: String(req.params.date),
      mealType: assertMealType(String(req.params.mealType)),
      actor: req.user!,
    });
    broadcastDomainEvent('meal:updated', { date: String(req.params.date), mealType: req.params.mealType });
    res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

router.put('/:date/:mealType/price', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { pricePaise, reason } = req.body || {};
    const result = await mealDayService.setPriceOverride({
      date: String(req.params.date),
      mealType: assertMealType(String(req.params.mealType)),
      pricePaise,
      reason,
      actor: req.user!,
    });
    broadcastDomainEvent('meal:updated', { date: String(req.params.date), mealType: req.params.mealType });
    res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

router.delete('/:date/:mealType/price', csrfOriginProtection, requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await mealDayService.clearPriceOverride({
      date: String(req.params.date),
      mealType: assertMealType(String(req.params.mealType)),
      actor: req.user!,
    });
    broadcastDomainEvent('meal:updated', { date: String(req.params.date), mealType: req.params.mealType });
    res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
});

export const mealDayRoutes = router;
