import { MonthlyBudget, IMonthlyBudget } from '../models/MonthlyBudget.js';
import { AuditLog } from '../models/AuditLog.js';
import { IUser } from '../models/User.js';
import { NotFoundError, ConflictError } from '../utils/errors.js';
import { CategoryBudgetsPaise } from '../types/index.js';
import { invalidateLedgerPeriodCaches } from '../utils/memoryCache.js';

export const getBudgets = async (): Promise<IMonthlyBudget[]> => {
  return MonthlyBudget.find().sort({ billingPeriod: -1 });
};

export const getBudgetByPeriod = async (
  billingPeriod: string
): Promise<IMonthlyBudget | null> => {
  return MonthlyBudget.findOne({ billingPeriod });
};

export const createBudget = async (
  data: {
    billingPeriod: string;
    totalBudgetPaise: number;
    categoryBudgetsPaise?: CategoryBudgetsPaise;
    notes?: string;
  },
  adminUser: IUser
): Promise<IMonthlyBudget> => {
  const existing = await MonthlyBudget.findOne({ billingPeriod: data.billingPeriod });
  if (existing) {
    throw new ConflictError(
      `A monthly budget for billing period '${data.billingPeriod}' already exists.`
    );
  }

  const budget = await MonthlyBudget.create({
    billingPeriod: data.billingPeriod,
    totalBudgetPaise: data.totalBudgetPaise,
    categoryBudgetsPaise: data.categoryBudgetsPaise || {},
    notes: data.notes,
    createdBy: adminUser._id,
  });

  await AuditLog.create({
    performedBy: adminUser._id,
    performerEmail: adminUser.email,
    action: 'CREATE',
    entityType: 'budget',
    entityId: budget._id.toString(),
    changesSummary: `Created budget for ${budget.billingPeriod}: ${budget.totalBudgetPaise} paise (₹${budget.totalBudgetPaise / 100})`,
  });

  invalidateLedgerPeriodCaches(budget.billingPeriod);
  return budget;
};

export const updateBudget = async (
  billingPeriod: string,
  data: {
    totalBudgetPaise?: number;
    categoryBudgetsPaise?: CategoryBudgetsPaise;
    notes?: string | null;
  },
  adminUser: IUser
): Promise<IMonthlyBudget> => {
  const budget = await MonthlyBudget.findOne({ billingPeriod });
  if (!budget) {
    throw new NotFoundError(`No monthly budget found for billing period '${billingPeriod}'`);
  }

  const prevTotal = budget.totalBudgetPaise;

  if (data.totalBudgetPaise !== undefined) {
    budget.totalBudgetPaise = data.totalBudgetPaise;
  }

  if (data.categoryBudgetsPaise !== undefined) {
    budget.categoryBudgetsPaise = {
      ...budget.categoryBudgetsPaise,
      ...data.categoryBudgetsPaise,
    };
  }

  if (data.notes !== undefined) {
    budget.notes = data.notes ?? undefined;
  }

  await budget.save();

  await AuditLog.create({
    performedBy: adminUser._id,
    performerEmail: adminUser.email,
    action: 'UPDATE',
    entityType: 'budget',
    entityId: budget._id.toString(),
    changesSummary: `Updated budget for ${billingPeriod}: ${prevTotal} -> ${budget.totalBudgetPaise} paise`,
  });

  invalidateLedgerPeriodCaches(billingPeriod);
  return budget;
};

export const deleteBudget = async (
  billingPeriod: string,
  adminUser: IUser
): Promise<boolean> => {
  const budget = await MonthlyBudget.findOne({ billingPeriod });
  if (!budget) {
    throw new NotFoundError(`No monthly budget found for billing period '${billingPeriod}'`);
  }

  await MonthlyBudget.findOneAndDelete({ billingPeriod });

  invalidateLedgerPeriodCaches(billingPeriod);

  await AuditLog.create({
    performedBy: adminUser._id,
    performerEmail: adminUser.email,
    action: 'DELETE',
    entityType: 'budget',
    entityId: budget._id.toString(),
    changesSummary: `Deleted monthly budget for ${billingPeriod} (${budget.totalBudgetPaise} paise)`,
  });

  return true;
};
