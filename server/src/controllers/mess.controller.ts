import { Request, Response, NextFunction } from 'express';
import * as messService from '../services/mess.service.js';
import { MealType } from '../types/index.js';
import { broadcastDomainEvent } from '../socket.js';

export const listMessPeriods = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const periods = await messService.getMessPeriods();
    res.status(200).json({
      success: true,
      data: { periods },
    });
  } catch (error) {
    next(error);
  }
};

export const getMessPeriod = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const period = await messService.getMessPeriod(String(req.params.period));
    res.status(200).json({
      success: true,
      data: { period },
    });
  } catch (error) {
    next(error);
  }
};

export const createOrUpdateMessPeriod = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const billingPeriod = String(req.params.period || req.body.billingPeriod);
    const period = await messService.createOrUpdateMessPeriod(
      billingPeriod,
      req.body,
      req.user!
    );
    broadcastDomainEvent('mess:updated', { billingPeriod, type: 'period' });
    res.status(200).json({
      success: true,
      data: { period },
      message: `Mess billing configuration for ${billingPeriod} saved successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

export const listMealRecords = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { billingPeriod, date, mealType, attended } = req.query;

    if (!billingPeriod || typeof billingPeriod !== 'string') {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'billingPeriod query parameter is required (e.g., ?billingPeriod=2026-10)',
        },
      });
      return;
    }

    const records = await messService.getMealRecords(billingPeriod, {
      date: typeof date === 'string' ? date : undefined,
      mealType: typeof mealType === 'string' ? (mealType as MealType) : undefined,
      attended: attended !== undefined ? attended === 'true' : undefined,
    });

    res.status(200).json({
      success: true,
      data: {
        records,
        count: records.length,
        billingPeriod,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const createMealRecord = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const record = await messService.createMealRecord(req.body, req.user!);
    broadcastDomainEvent('meal:updated', {
      billingPeriod: record.billingPeriod,
      date: record.date,
      mealType: record.mealType,
      type: 'create',
    });
    res.status(201).json({
      success: true,
      data: { record },
      message: `Meal record for ${record.mealType} on ${record.date} created.`,
    });
  } catch (error) {
    next(error);
  }
};

export const updateMealRecord = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const record = await messService.updateMealRecord(
      String(req.params.id),
      req.body,
      req.user!
    );
    broadcastDomainEvent('meal:updated', {
      billingPeriod: record.billingPeriod,
      date: record.date,
      mealType: record.mealType,
      type: 'update',
    });
    res.status(200).json({
      success: true,
      data: { record },
      message: 'Meal record updated successfully.',
    });
  } catch (error) {
    next(error);
  }
};

export const deleteMealRecord = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await messService.deleteMealRecord(String(req.params.id), req.user!);
    broadcastDomainEvent('meal:updated', { type: 'delete' });
    res.status(200).json({
      success: true,
      data: null,
      message: 'Meal record deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};
