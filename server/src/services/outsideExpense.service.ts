import { OutsideExpense, IOutsideExpense } from '../models/OutsideExpense.js';
import { AuditLog } from '../models/AuditLog.js';
import { IUser } from '../models/User.js';
import { NotFoundError } from '../utils/errors.js';
import { OutsideExpenseCategory, PaymentMethod } from '../types/index.js';
import { invalidateLedgerPeriodCaches } from '../utils/memoryCache.js';

export interface OutsideExpenseFilterQuery {
  search?: string;
  category?: OutsideExpenseCategory | string;
  paymentMethod?: PaymentMethod | string;
  billingPeriod?: string;
  startDate?: string;
  endDate?: string;
  sortBy?: 'date' | 'amountPaise';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface PaginatedExpenses {
  expenses: IOutsideExpense[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    totalAmountPaise: number;
  };
}

export const getOutsideExpenses = async (
  options: OutsideExpenseFilterQuery = {}
): Promise<PaginatedExpenses> => {
  const query: Record<string, unknown> = {};

  if (options.search && options.search.trim()) {
    query.title = { $regex: options.search.trim(), $options: 'i' };
  }

  if (options.category && options.category !== 'all') {
    query.category = options.category;
  }

  if (options.paymentMethod && options.paymentMethod !== 'all') {
    query.paymentMethod = options.paymentMethod;
  }

  if (options.billingPeriod) {
    query.billingPeriod = options.billingPeriod;
  }

  if (options.startDate || options.endDate) {
    query.date = {};
    if (options.startDate) {
      (query.date as Record<string, string>).$gte = options.startDate;
    }
    if (options.endDate) {
      (query.date as Record<string, string>).$lte = options.endDate;
    }
  }

  const page = Math.max(1, options.page || 1);
  const limit = Math.min(100, Math.max(1, options.limit || 50));
  const skip = (page - 1) * limit;

  const sortDirection = options.sortOrder === 'asc' ? 1 : -1;
  const sortField = options.sortBy === 'amountPaise' ? 'amountPaise' : 'date';
  const sortObj: Record<string, 1 | -1> = { [sortField]: sortDirection };

  // Run total count & aggregation for total amount in parallel
  const [total, expenses, aggregateResult] = await Promise.all([
    OutsideExpense.countDocuments(query),
    OutsideExpense.find(query).sort(sortObj).skip(skip).limit(limit),
    OutsideExpense.aggregate([
      { $match: query },
      { $group: { _id: null, totalAmountPaise: { $sum: '$amountPaise' } } },
    ]),
  ]);

  const totalAmountPaise = aggregateResult[0]?.totalAmountPaise || 0;
  const totalPages = Math.ceil(total / limit) || 1;

  return {
    expenses,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      totalAmountPaise,
    },
  };
};

export const getOutsideExpenseById = async (id: string): Promise<IOutsideExpense> => {
  const expense = await OutsideExpense.findById(id);
  if (!expense) {
    throw new NotFoundError(`Outside expense with ID '${id}' was not found`);
  }
  return expense;
};

export const createOutsideExpense = async (
  data: {
    title: string;
    amountPaise: number;
    category: OutsideExpenseCategory;
    date: string;
    billingPeriod?: string;
    paymentMethod: PaymentMethod;
    notes?: string;
    receiptReference?: string;
  },
  adminUser: IUser
): Promise<IOutsideExpense> => {
  const billingPeriod = data.billingPeriod || data.date.slice(0, 7);

  const expense = await OutsideExpense.create({
    title: data.title.trim(),
    amountPaise: data.amountPaise,
    category: data.category,
    date: data.date,
    billingPeriod,
    paymentMethod: data.paymentMethod,
    notes: data.notes,
    receiptReference: data.receiptReference,
    createdBy: adminUser._id,
  });

  await AuditLog.create({
    performedBy: adminUser._id,
    performerEmail: adminUser.email,
    action: 'CREATE',
    entityType: 'outside_expense',
    entityId: expense._id.toString(),
    changesSummary: `Logged expense '${expense.title}' (${expense.category}): ${expense.amountPaise} paise (₹${expense.amountPaise / 100}) via ${expense.paymentMethod} on ${expense.date}`,
  });

  invalidateLedgerPeriodCaches(billingPeriod);
  return expense;
};

export const updateOutsideExpense = async (
  id: string,
  data: Partial<IOutsideExpense>,
  adminUser: IUser
): Promise<IOutsideExpense> => {
  const expense = await OutsideExpense.findById(id);
  if (!expense) {
    throw new NotFoundError(`Outside expense with ID '${id}' was not found`);
  }

  const prevTitle = expense.title;
  const prevAmount = expense.amountPaise;

  if (data.title !== undefined) expense.title = data.title.trim();
  if (data.amountPaise !== undefined) expense.amountPaise = data.amountPaise;
  if (data.category !== undefined) expense.category = data.category;
  if (data.date !== undefined) {
    expense.date = data.date;
    expense.billingPeriod = data.billingPeriod || data.date.slice(0, 7);
  }
  if (data.billingPeriod !== undefined) expense.billingPeriod = data.billingPeriod;
  if (data.paymentMethod !== undefined) expense.paymentMethod = data.paymentMethod;
  if (data.notes !== undefined) expense.notes = data.notes;
  if (data.receiptReference !== undefined) expense.receiptReference = data.receiptReference;

  await expense.save();

  await AuditLog.create({
    performedBy: adminUser._id,
    performerEmail: adminUser.email,
    action: 'UPDATE',
    entityType: 'outside_expense',
    entityId: expense._id.toString(),
    changesSummary: `Updated expense '${prevTitle}' -> '${expense.title}': ${prevAmount} -> ${expense.amountPaise} paise`,
  });

  invalidateLedgerPeriodCaches(expense.billingPeriod);
  return expense;
};

export const deleteOutsideExpense = async (
  id: string,
  adminUser: IUser
): Promise<boolean> => {
  const expense = await OutsideExpense.findById(id);
  if (!expense) {
    throw new NotFoundError(`Outside expense with ID '${id}' was not found`);
  }

  await OutsideExpense.findByIdAndDelete(id);

  await AuditLog.create({
    performedBy: adminUser._id,
    performerEmail: adminUser.email,
    action: 'DELETE',
    entityType: 'outside_expense',
    entityId: id,
    changesSummary: `Deleted expense '${expense.title}' (${expense.amountPaise} paise)`,
  });

  invalidateLedgerPeriodCaches(expense.billingPeriod);
  return true;
};
