import { Request, Response, NextFunction } from 'express';
import * as expenseService from '../services/outsideExpense.service.js';
import { broadcastDomainEvent } from '../socket.js';

export const listExpenses = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const {
      search,
      category,
      paymentMethod,
      billingPeriod,
      startDate,
      endDate,
      sortBy,
      sortOrder,
      page,
      limit,
    } = req.query;

    const result = await expenseService.getOutsideExpenses({
      search: typeof search === 'string' ? search : undefined,
      category: typeof category === 'string' ? category : undefined,
      paymentMethod: typeof paymentMethod === 'string' ? paymentMethod : undefined,
      billingPeriod: typeof billingPeriod === 'string' ? billingPeriod : undefined,
      startDate: typeof startDate === 'string' ? startDate : undefined,
      endDate: typeof endDate === 'string' ? endDate : undefined,
      sortBy: sortBy === 'amountPaise' ? 'amountPaise' : 'date',
      sortOrder: sortOrder === 'asc' ? 'asc' : 'desc',
      page: page ? parseInt(page as string, 10) : 1,
      limit: limit ? parseInt(limit as string, 10) : 50,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getExpense = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const expense = await expenseService.getOutsideExpenseById(String(req.params.id));
    res.status(200).json({
      success: true,
      data: { expense },
    });
  } catch (error) {
    next(error);
  }
};

export const createExpense = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const expense = await expenseService.createOutsideExpense(req.body, req.user!);
    broadcastDomainEvent('outside-expenses:updated', {
      billingPeriod: expense.billingPeriod,
      date: expense.date,
      type: 'create',
    });
    res.status(201).json({
      success: true,
      data: { expense },
      message: `Outside expense '${expense.title}' recorded successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

export const updateExpense = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const expense = await expenseService.updateOutsideExpense(
      String(req.params.id),
      req.body,
      req.user!
    );
    broadcastDomainEvent('outside-expenses:updated', {
      billingPeriod: expense.billingPeriod,
      date: expense.date,
      type: 'update',
    });
    res.status(200).json({
      success: true,
      data: { expense },
      message: `Outside expense '${expense.title}' updated successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteExpense = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await expenseService.deleteOutsideExpense(String(req.params.id), req.user!);
    broadcastDomainEvent('outside-expenses:updated', { type: 'delete' });
    res.status(200).json({
      success: true,
      data: null,
      message: 'Outside expense deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};
