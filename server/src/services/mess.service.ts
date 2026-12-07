import { MessBillingPeriod, IMessBillingPeriod } from '../models/MessBillingPeriod.js';
import { MealRecord, IMealRecord } from '../models/MealRecord.js';
import { AuditLog } from '../models/AuditLog.js';
import { IUser } from '../models/User.js';
import { MealType } from '../types/index.js';
import { NotFoundError, ConflictError, ValidationError } from '../utils/errors.js';
import { DEFAULT_MEAL_RATES_PAISE } from '../utils/money.js';
import { invalidateLedgerPeriodCaches } from '../utils/memoryCache.js';

export interface MealFilter {
  date?: string;
  mealType?: MealType;
  attended?: boolean;
}

export const getMessPeriods = async (): Promise<IMessBillingPeriod[]> => {
  return MessBillingPeriod.find().sort({ billingPeriod: -1 });
};

export const getMessPeriod = async (billingPeriod: string): Promise<IMessBillingPeriod | null> => {
  return MessBillingPeriod.findOne({ billingPeriod });
};

export const recalculatePeriodMessExpense = async (billingPeriod: string): Promise<number> => {
  const period = await MessBillingPeriod.findOne({ billingPeriod });
  if (!period) return 0;

  if (period.billingMode === 'fixed') {
    const total = period.fixedFeePaise || 0;
    period.totalCalculatedMessExpensePaise = total;
    await period.save();
  invalidateLedgerPeriodCaches(billingPeriod);
    return total;
  } else {
    // Mode is per_meal: sum of all attended chargeable meals
    const meals = await MealRecord.find({ billingPeriod, isChargeable: true });
    const total = meals.reduce((sum, meal) => sum + (meal.costPaise || 0), 0);
    period.totalCalculatedMessExpensePaise = total;
    await period.save();
  invalidateLedgerPeriodCaches(billingPeriod);
    return total;
  }
};

export const createOrUpdateMessPeriod = async (
  billingPeriod: string,
  data: Partial<IMessBillingPeriod>,
  adminUser: IUser
): Promise<IMessBillingPeriod> => {
  let period = await MessBillingPeriod.findOne({ billingPeriod });
  const isNew = !period;
  const previousMode = period?.billingMode;

  if (!period) {
    if (data.billingMode === 'fixed' && (!data.fixedFeePaise || data.fixedFeePaise <= 0)) {
      throw new ValidationError('Fixed fee in paise is required and must be positive when mode is fixed.');
    }

    period = new MessBillingPeriod({
      billingPeriod,
      billingMode: data.billingMode || 'fixed',
      fixedFeePaise: data.fixedFeePaise,
      fixedPaymentStatus: data.fixedPaymentStatus || 'pending',
      status: data.status || 'active',
      ratesPaise: data.ratesPaise || DEFAULT_MEAL_RATES_PAISE,
      remarks: data.remarks,
    });
  } else {
    if (data.billingMode !== undefined) period.billingMode = data.billingMode;
    if (data.fixedFeePaise !== undefined) period.fixedFeePaise = data.fixedFeePaise;
    if (data.fixedPaymentStatus !== undefined) period.fixedPaymentStatus = data.fixedPaymentStatus;
    if (data.status !== undefined) period.status = data.status;
    if (data.ratesPaise !== undefined) {
      period.ratesPaise = {
        breakfast: data.ratesPaise.breakfast ?? period.ratesPaise?.breakfast,
        lunch: data.ratesPaise.lunch ?? period.ratesPaise?.lunch,
        snacks: data.ratesPaise.snacks ?? period.ratesPaise?.snacks,
        dinner: data.ratesPaise.dinner ?? period.ratesPaise?.dinner,
      };
    }
    if (data.remarks !== undefined) period.remarks = data.remarks;
  }

  // Handle anti-duplication synchronization if mode switched
  if (previousMode && previousMode !== period.billingMode) {
    if (period.billingMode === 'fixed') {
      // Switched to Fixed Mode: Mark all meals non-chargeable (costPaise = 0)
      await MealRecord.updateMany(
        { billingPeriod },
        { $set: { isChargeable: false, costPaise: 0 } }
      );
    } else {
      // Switched to Per-Meal Mode: Mark all meals chargeable and compute cost based on attendance
      const meals = await MealRecord.find({ billingPeriod });
      for (const meal of meals) {
        meal.isChargeable = true;
        meal.costPaise = meal.attended ? meal.ratePaise : 0;
        await meal.save();
      }
    }
  }

  // Compute total
  if (period.billingMode === 'fixed') {
    period.totalCalculatedMessExpensePaise = period.fixedFeePaise || 0;
  } else {
    const meals = await MealRecord.find({ billingPeriod, isChargeable: true });
    period.totalCalculatedMessExpensePaise = meals.reduce((sum, m) => sum + (m.costPaise || 0), 0);
  }

  await period.save();
  invalidateLedgerPeriodCaches(billingPeriod);

  await AuditLog.create({
    performedBy: adminUser._id,
    performerEmail: adminUser.email,
    action: isNew ? 'CREATE' : 'UPDATE',
    entityType: 'billing_period',
    entityId: period._id.toString(),
    changesSummary: `${isNew ? 'Created' : 'Updated'} mess period ${billingPeriod}: Mode=${period.billingMode}, Expense=${period.totalCalculatedMessExpensePaise} paise`,
  });

  return period;
};

export const getMealRecords = async (
  billingPeriod: string,
  filter: MealFilter = {}
): Promise<IMealRecord[]> => {
  const query: Record<string, unknown> = { billingPeriod };

  if (filter.date) query.date = filter.date;
  if (filter.mealType) query.mealType = filter.mealType;
  if (filter.attended !== undefined) query.attended = filter.attended;

  return MealRecord.find(query).sort({ date: -1, mealType: 1 });
};

export const createMealRecord = async (
  data: {
    billingPeriod: string;
    date: string;
    mealType: MealType;
    ratePaise?: number;
    attended?: boolean;
    notes?: string;
  },
  adminUser: IUser
): Promise<IMealRecord> => {
  // Prevent duplicate meal records on same date and meal type
  const duplicate = await MealRecord.findOne({
    billingPeriod: data.billingPeriod,
    date: data.date,
    mealType: data.mealType,
  });

  if (duplicate) {
    throw new ConflictError(
      `A meal record for ${data.mealType} on ${data.date} already exists in billing period ${data.billingPeriod}.`
    );
  }

  // Check period configuration to determine billing mode and meal rates
  const period = await MessBillingPeriod.findOne({ billingPeriod: data.billingPeriod });
  const isFixedMode = period?.billingMode === 'fixed';

  // Determine rate
  let ratePaise = data.ratePaise;
  if (ratePaise === undefined) {
    const rates: any = period?.ratesPaise || DEFAULT_MEAL_RATES_PAISE;
    ratePaise = rates[data.mealType] ?? DEFAULT_MEAL_RATES_PAISE[data.mealType];
  }

  const attended = data.attended !== undefined ? data.attended : true;

  // Anti-duplication rule: If fixed mode, meal is not chargeable (cost = 0)
  const isChargeable = !isFixedMode;
  const costPaise = isChargeable && attended ? ratePaise : 0;

  const record = await MealRecord.create({
    billingPeriod: data.billingPeriod,
    date: data.date,
    mealType: data.mealType,
    ratePaise,
    attended,
    costPaise,
    isChargeable,
    notes: data.notes,
  });

  // Ensure a MessBillingPeriod exists in per_meal mode and recalculate totals
  if (!period) {
    await MessBillingPeriod.create({
      billingPeriod: data.billingPeriod,
      billingMode: 'per_meal',
      status: 'active',
      ratesPaise: DEFAULT_MEAL_RATES_PAISE,
      totalCalculatedMessExpensePaise: costPaise,
    });
  } else if (!isFixedMode) {
    await recalculatePeriodMessExpense(data.billingPeriod);
  }

  await AuditLog.create({
    performedBy: adminUser._id,
    performerEmail: adminUser.email,
    action: 'CREATE',
    entityType: 'mess_log',
    entityId: record._id.toString(),
    changesSummary: `Logged ${record.mealType} meal on ${record.date} (${record.billingPeriod}): Attended=${record.attended}, Chargeable=${record.isChargeable}, Cost=${record.costPaise} paise`,
  });

  invalidateLedgerPeriodCaches(data.billingPeriod);
  return record;
};

export const updateMealRecord = async (
  id: string,
  data: Partial<IMealRecord>,
  adminUser: IUser
): Promise<IMealRecord> => {
  const record = await MealRecord.findById(id);
  if (!record) {
    throw new NotFoundError(`Meal record with ID '${id}' was not found`);
  }

  if (data.ratePaise !== undefined) record.ratePaise = data.ratePaise;
  if (data.attended !== undefined) record.attended = data.attended;
  if (data.notes !== undefined) record.notes = data.notes;

  // Recompute costPaise
  if (!record.isChargeable || !record.attended) {
    record.costPaise = 0;
  } else {
    record.costPaise = record.ratePaise;
  }

  await record.save();

  // Recalculate period totals if chargeable
  if (record.isChargeable) {
    await recalculatePeriodMessExpense(record.billingPeriod);
  }

  await AuditLog.create({
    performedBy: adminUser._id,
    performerEmail: adminUser.email,
    action: 'UPDATE',
    entityType: 'mess_log',
    entityId: record._id.toString(),
    changesSummary: `Updated ${record.mealType} on ${record.date}: Attended=${record.attended}, Cost=${record.costPaise} paise`,
  });

  invalidateLedgerPeriodCaches(record.billingPeriod);
  return record;
};

export const deleteMealRecord = async (id: string, adminUser: IUser): Promise<boolean> => {
  const record = await MealRecord.findById(id);
  if (!record) {
    throw new NotFoundError(`Meal record with ID '${id}' was not found`);
  }

  const { billingPeriod, isChargeable, date, mealType } = record;
  await MealRecord.findByIdAndDelete(id);

  if (isChargeable) {
    await recalculatePeriodMessExpense(billingPeriod);
  }

  await AuditLog.create({
    performedBy: adminUser._id,
    performerEmail: adminUser.email,
    action: 'DELETE',
    entityType: 'mess_log',
    entityId: id,
    changesSummary: `Deleted ${mealType} meal record on ${date} (${billingPeriod})`,
  });

  invalidateLedgerPeriodCaches(billingPeriod);
  return true;
};
