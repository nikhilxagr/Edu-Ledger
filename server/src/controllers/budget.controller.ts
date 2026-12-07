import { Request, Response, NextFunction } from 'express';
import * as budgetService from '../services/budget.service.js';
import { broadcastDomainEvent } from '../socket.js';

export const listBudgets = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const budgets = await budgetService.getBudgets();
    res.status(200).json({
      success: true,
      data: { budgets },
    });
  } catch (error) {
    next(error);
  }
};

export const getBudget = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const budget = await budgetService.getBudgetByPeriod(String(req.params.period));
    res.status(200).json({
      success: true,
      data: { budget },
    });
  } catch (error) {
    next(error);
  }
};

export const createBudget = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const budget = await budgetService.createBudget(req.body, req.user!);
    broadcastDomainEvent('budgets:updated', {
      billingPeriod: budget.billingPeriod,
      type: 'create',
    });
    res.status(201).json({
      success: true,
      data: { budget },
      message: `Monthly budget for ${budget.billingPeriod} created successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

export const updateBudget = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const budget = await budgetService.updateBudget(
      String(req.params.period),
      req.body,
      req.user!
    );
    broadcastDomainEvent('budgets:updated', {
      billingPeriod: budget.billingPeriod,
      type: 'update',
    });
    res.status(200).json({
      success: true,
      data: { budget },
      message: `Monthly budget for ${budget.billingPeriod} updated successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteBudget = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await budgetService.deleteBudget(String(req.params.period), req.user!);
    broadcastDomainEvent('budgets:updated', {
      billingPeriod: String(req.params.period),
      type: 'delete',
    });
    res.status(200).json({
      success: true,
      data: null,
      message: `Monthly budget for ${req.params.period} deleted successfully.`,
    });
  } catch (error) {
    next(error);
  }
};
