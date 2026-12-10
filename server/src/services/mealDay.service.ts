import { MealDay, IMealDay, MealParticipationStatus } from '../models/MealDay.js';
import { MessBillingPeriod } from '../models/MessBillingPeriod.js';
import { PublishedReport } from '../models/PublishedReport.js';
import { MealType, UserRole } from '../types/index.js';
import { IUser } from '../models/User.js';
import {
  APP_TIMEZONE,
  canEditDate,
  firstDateOfMonth,
  getLogicalDateInTimeZone,
  getNextLogicalDate,
  isValidLogicalDate,
  isValidLogicalMonth,
  lastDateOfMonth,
} from '../utils/date.js';
import { DEFAULT_MEAL_RATES_PAISE, isValidPaise, MEAL_TYPES } from '../utils/money.js';
import { AppError, ConflictError, ForbiddenError } from '../utils/errors.js';
import { studentResolver } from './studentResolver.service.js';
import {
  deriveParticipationStatuses,
  getEffectiveMealAllocation,
  NormalizedAllocation,
  resolvePhysicalPlateLimit,
  splitMealCost,
  validatePlateAllocation,
} from './plateAllocation.service.js';
import { assertOperationalFinancialDate } from './systemSettings.service.js';
import { env } from '../config/env.js';
import { invalidateLedgerPeriodCaches, serverCache } from '../utils/memoryCache.js';

const CALENDAR_CACHE_TTL_MS = 3 * 60 * 1000;

function mapToRecord<T>(val: Map<string, T> | Record<string, T> | undefined | null): Record<string, T> {
  if (!val) return {};
  if (val instanceof Map) return Object.fromEntries(val.entries());
  return { ...val };
}

function normalizeDocAllocation(raw: any, participants: string[]): NormalizedAllocation | null {
  if (!raw || !Array.isArray(raw.plates)) return null;
  return {
    mode: raw.mode === 'default' ? 'default' : 'custom',
    plates: raw.plates.map((p: any) => ({
      shares: Object.fromEntries(
        participants.map((id) => [
          id,
          p.shares instanceof Map ? p.shares.get(id) ?? 0 : p.shares?.[id] ?? 0,
        ])
      ),
    })),
  };
}

async function resolveMonthMealRates(billingPeriod: string): Promise<Record<MealType, number>> {
  const period = await MessBillingPeriod.findOne({ billingPeriod }).lean();
  return {
    breakfast: period?.ratesPaise?.breakfast ?? DEFAULT_MEAL_RATES_PAISE.breakfast,
    lunch: period?.ratesPaise?.lunch ?? DEFAULT_MEAL_RATES_PAISE.lunch,
    snacks: period?.ratesPaise?.snacks ?? DEFAULT_MEAL_RATES_PAISE.snacks,
    dinner: period?.ratesPaise?.dinner ?? DEFAULT_MEAL_RATES_PAISE.dinner,
  };
}

async function isMonthLockedByReportOrSettlement(billingPeriod: string): Promise<boolean> {
  // Check published report only if explicitly locked (optional MonthlySettlement model in Phase 6)
  const report = await PublishedReport.findOne({ billingPeriod }).lean();
  return Boolean((report as any)?.isClosed);
}

export async function serializeMealDay(
  dayDoc: Record<string, any> | null,
  date: string,
  options: {
    eligibleStudents?: Array<{ studentId: string; displayName: string }>;
    allStudentsById?: Map<string, string>;
    defaultRates?: Record<MealType, number>;
    user?: IUser | null;
  } = {}
) {
  const billingPeriod = date.slice(0, 7);
  const eligible = options.eligibleStudents ?? (await studentResolver.listEligibleOn(date));
  const defaultRates = options.defaultRates ?? (await resolveMonthMealRates(billingPeriod));
  const allById =
    options.allStudentsById ??
    new Map((await studentResolver.listAll()).map((s) => [s.studentId, s.displayName]));

  const participantOrder: string[] = dayDoc?.participantOrder?.length
    ? dayDoc.participantOrder
    : eligible.map((s) => s.studentId);

  const participantNames = Object.fromEntries(
    participantOrder.map((id) => [id, allById.get(id) ?? id])
  );

  const meals: Record<string, any> = {};
  let dayTotalCostPaise = 0;

  for (const mealType of MEAL_TYPES) {
    const rawStatuses = mapToRecord<MealParticipationStatus>(dayDoc?.statuses?.[mealType]);
    const statuses: Record<string, MealParticipationStatus> = Object.fromEntries(
      participantOrder.map((id) => [id, rawStatuses[id] ?? 'not_set'])
    );
    const customAllocation = normalizeDocAllocation(dayDoc?.allocations?.[mealType], participantOrder);
    const effectiveAllocation = getEffectiveMealAllocation({
      statuses,
      customAllocation,
      participants: participantOrder,
    });
    const override = dayDoc?.priceOverrides?.[mealType] ?? null;
    const pricePaise =
      override && typeof override.pricePaise === 'number'
        ? override.pricePaise
        : defaultRates[mealType];

    const cost = splitMealCost({
      date,
      mealType,
      effectiveAllocation,
      pricePaise,
      participants: participantOrder,
    });

    dayTotalCostPaise += cost.totalCostPaise;

    const memberUnitsMap = Object.fromEntries(
      participantOrder.map((id) => [id, cost.members?.[id]?.shareUnits ?? 0])
    );
    const totalUnitsCount = Object.values(memberUnitsMap).reduce((sum, u) => sum + u, 0);
    const uiAllocation = {
      mode: effectiveAllocation.mode === 'custom' ? ('shared' as const) : ('individual' as const),
      totalPlates: cost.physicalPlates,
      memberUnits: memberUnitsMap,
    };

    meals[mealType] = {
      mealType,
      statuses,
      allocation: effectiveAllocation,
      customAllocation: customAllocation
        ? {
            mode: 'shared' as const,
            totalPlates: customAllocation.plates.length,
            memberUnits: memberUnitsMap,
          }
        : null,
      effectiveAllocation: uiAllocation,
      priceOverride: override
        ? { pricePaise: override.pricePaise, reason: override.reason ?? null }
        : null,
      pricePaise,
      defaultPricePaise: defaultRates[mealType],
      effectivePricePaise: pricePaise,
      cost: {
        ...cost,
        baseTotalPaise: cost.totalCostPaise,
        totalPlates: cost.physicalPlates,
        totalUnits: totalUnitsCount,
        memberUnits: memberUnitsMap,
      },
    };
  }

  const role: UserRole | undefined = options.user?.role;
  const isPrivileged = role === 'super_admin' || role === 'admin' || role === 'member';
  const dateEditable = canEditDate({ role, targetDate: date, timeZone: APP_TIMEZONE });
  const editableMemberIds = !dateEditable
    ? []
    : role === 'super_admin' || role === 'admin'
    ? [...participantOrder]
    : role === 'member' && options.user?.memberId && participantOrder.includes(options.user.memberId)
    ? [options.user.memberId]
    : [];

  // Redact individual student names, IDs, and per-member amounts for unauthenticated public visitors
  const sanitizedMeals = isPrivileged
    ? meals
    : Object.fromEntries(
        Object.entries(meals).map(([k, v]) => [
          k,
          {
            ...v,
            statuses: {},
            allocation: { mode: v.allocation.mode, plates: [] },
            cost: {
              ...v.cost,
              memberUnits: {},
              memberAmountsPaise: {},
            },
          },
        ])
      );

  return {
    date,
    billingPeriod,
    saved: Boolean(dayDoc),
    revision: dayDoc?.revision ?? 0,
    participantOrder: isPrivileged ? participantOrder : [],
    participantNames: isPrivileged ? participantNames : {},
    meals: sanitizedMeals,
    dayTotalCostPaise,
    permissions: {
      canEdit: dateEditable && editableMemberIds.length > 0,
      canConfigureAllocation: dateEditable && (role === 'super_admin' || role === 'admin'),
      canConfigurePrice: dateEditable && (role === 'super_admin' || role === 'admin'),
      editableMemberIds,
    },
  };
}

export const mealDayService = {
  async getDay(date: string, user?: IUser | null) {
    if (!isValidLogicalDate(date)) {
      throw new AppError('Date must be formatted as YYYY-MM-DD.', 400, 'VALIDATION_ERROR');
    }
    const doc = await MealDay.findOne({ date }).lean();
    return serializeMealDay(doc, date, { user });
  },

  async getToday(user?: IUser | null) {
    const today = getLogicalDateInTimeZone(new Date(), APP_TIMEZONE);
    return this.getDay(today, user);
  },

  async getMonthCalendar(month: string, user?: IUser | null) {
    if (!isValidLogicalMonth(month)) {
      throw new AppError('Month must be formatted as YYYY-MM.', 400, 'VALIDATION_ERROR');
    }
    const roleScope = !user
      ? 'public'
      : user.role === 'admin' || user.role === 'super_admin'
      ? 'admin'
      : `member:${user.memberId || String(user._id)}`;

    return serverCache.getOrSet(`calendar:${month}:${roleScope}`, CALENDAR_CACHE_TTL_MS, async () => {
      const start = firstDateOfMonth(month);
      const end = lastDateOfMonth(month);
      const dates: string[] = [];
      let cursor = start;
      while (cursor <= end) {
        dates.push(cursor);
        cursor = getNextLogicalDate(cursor);
      }

      const [docs, eligibleByDate, allStudents, defaultRates] = await Promise.all([
        MealDay.find({ billingPeriod: month }).lean(),
        studentResolver.listEligibleOnDates(dates),
        studentResolver.listAll(),
        resolveMonthMealRates(month),
      ]);

      const docByDate = new Map(docs.map((d) => [d.date, d]));
      const allStudentsById = new Map(allStudents.map((s) => [s.studentId, s.displayName]));

      const days = await Promise.all(
        dates.map((date) =>
          serializeMealDay(docByDate.get(date) ?? null, date, {
            eligibleStudents: eligibleByDate.get(date) ?? [],
            allStudentsById,
            defaultRates,
            user,
          })
        )
      );

      return {
        month,
        today: getLogicalDateInTimeZone(new Date(), APP_TIMEZONE),
        defaultRates,
        days,
      };
    });
  },

  async changeStatus(params: {
    date: string;
    mealType: MealType;
    memberId: string;
    status: 'taking' | 'skip';
    expectedRevision?: number;
    actor: IUser;
  }) {
    const { date, mealType, memberId, status, expectedRevision, actor } = params;
    if (!isValidLogicalDate(date)) {
      throw new AppError('Date must be formatted as YYYY-MM-DD.', 400, 'VALIDATION_ERROR');
    }
    if (!canEditDate({ role: actor.role, targetDate: date })) {
      throw new ForbiddenError('You are only authorized to modify meals for today.');
    }
    if (actor.role === 'member' && actor.memberId !== memberId) {
      throw new ForbiddenError('Members may only modify their own meal attendance.');
    }
    await assertOperationalFinancialDate(date);
    if (await isMonthLockedByReportOrSettlement(date.slice(0, 7))) {
      throw new ConflictError('This billing month is closed and locked against meal edits.');
    }

    let doc = await MealDay.findOne({ date });
    if (!doc) {
      const eligible = await studentResolver.listEligibleOn(date);
      const participantOrder = eligible.map((s) => s.studentId);
      if (!participantOrder.includes(memberId)) {
        await studentResolver.assertEligible(memberId, date);
      }
      doc = new MealDay({
        date,
        billingPeriod: date.slice(0, 7),
        participantOrder,
      });
    } else if (!doc.participantOrder.includes(memberId)) {
      throw new ConflictError(`Student '${memberId}' is not part of this day's recorded participant roster.`);
    }

    if (expectedRevision !== undefined && doc.revision !== expectedRevision) {
      throw new ConflictError('This meal day was updated concurrently. Reload and try again.');
    }

    const statusMap = doc.statuses[mealType] ?? new Map<string, MealParticipationStatus>();
    const previousStatus = statusMap.get(memberId) ?? 'not_set';
    if (previousStatus === status) {
      return { changed: false, data: await serializeMealDay(doc.toObject(), date, { user: actor }) };
    }

    statusMap.set(memberId, status);
    doc.statuses[mealType] = statusMap;

    // Reset custom allocation when status changes so billing stays consistent with attendance
    let allocationReset = false;
    if (doc.allocations[mealType]?.mode === 'custom') {
      doc.allocations[mealType] = null;
      allocationReset = true;
    }

    doc.revision += 1;
    doc.changes.push({
      changedAt: new Date(),
      actorRole: actor.role,
      actorEmail: actor.email,
      actorMemberId: actor.memberId ?? null,
      mealType,
      changeKind: 'status',
      memberId,
      from: previousStatus,
      to: status,
      reason: allocationReset ? 'Status toggled; custom plate allocation reset to default' : null,
    });

    await doc.save();
    invalidateLedgerPeriodCaches(date.slice(0, 7));
    return {
      changed: true,
      allocationReset,
      data: await serializeMealDay(doc.toObject(), date, { user: actor }),
    };
  },

  async setAllocation(params: {
    date: string;
    mealType: MealType;
    allocation: any;
    expectedRevision?: number;
    actor: IUser;
  }) {
    const { date, mealType, allocation, expectedRevision, actor } = params;
    if (!canEditDate({ role: actor.role, targetDate: date })) {
      throw new ForbiddenError('You are only authorized to modify plate allocations for today.');
    }
    await assertOperationalFinancialDate(date);
    if (await isMonthLockedByReportOrSettlement(date.slice(0, 7))) {
      throw new ConflictError('This billing month is closed.');
    }

    let doc = await MealDay.findOne({ date });
    if (!doc) {
      const eligible = await studentResolver.listEligibleOn(date);
      doc = new MealDay({
        date,
        billingPeriod: date.slice(0, 7),
        participantOrder: eligible.map((s) => s.studentId),
      });
    }

    if (expectedRevision !== undefined && doc.revision !== expectedRevision) {
      throw new ConflictError('This meal day was updated concurrently. Reload and try again.');
    }

    const maxPlates = resolvePhysicalPlateLimit(
      doc.participantOrder.length,
      env.MEAL_MAX_PHYSICAL_PLATES
    );
    const normalized = validatePlateAllocation(allocation, {
      participants: doc.participantOrder,
      maxPhysicalPlates: maxPlates,
    });

    doc.allocations[mealType] = {
      mode: normalized.mode,
      plates: normalized.plates.map((p) => ({ shares: new Map(Object.entries(p.shares)) })),
    };

    const derived = deriveParticipationStatuses(normalized, doc.participantOrder);
    const statusMap = new Map<string, MealParticipationStatus>(Object.entries(derived));
    doc.statuses[mealType] = statusMap;

    doc.revision += 1;
    doc.changes.push({
      changedAt: new Date(),
      actorRole: actor.role,
      actorEmail: actor.email,
      actorMemberId: actor.memberId ?? null,
      mealType,
      changeKind: 'allocation',
      to: normalized,
    });

    await doc.save();
    invalidateLedgerPeriodCaches(date.slice(0, 7));
    return { changed: true, data: await serializeMealDay(doc.toObject(), date, { user: actor }) };
  },

  async clearAllocation(params: { date: string; mealType: MealType; actor: IUser }) {
    const { date, mealType, actor } = params;
    if (!canEditDate({ role: actor.role, targetDate: date })) {
      throw new ForbiddenError('You are only authorized to clear plate allocations for today.');
    }
    const doc = await MealDay.findOne({ date });
    if (!doc || !doc.allocations[mealType]) {
      return { changed: false, data: await this.getDay(date, actor) };
    }

    doc.allocations[mealType] = null;
    doc.revision += 1;
    doc.changes.push({
      changedAt: new Date(),
      actorRole: actor.role,
      actorEmail: actor.email,
      actorMemberId: actor.memberId ?? null,
      mealType,
      changeKind: 'allocation',
      to: null,
      reason: 'Cleared custom plate allocation',
    });
    await doc.save();
    invalidateLedgerPeriodCaches(date.slice(0, 7));
    return { changed: true, data: await serializeMealDay(doc.toObject(), date, { user: actor }) };
  },

  async setPriceOverride(params: {
    date: string;
    mealType: MealType;
    pricePaise: number;
    reason?: string;
    actor: IUser;
  }) {
    const { date, mealType, pricePaise, reason, actor } = params;
    if (!canEditDate({ role: actor.role, targetDate: date })) {
      throw new ForbiddenError('You are only authorized to override prices for today.');
    }
    if (!isValidPaise(pricePaise)) {
      throw new AppError('pricePaise must be a non-negative integer.', 400, 'VALIDATION_ERROR');
    }
    await assertOperationalFinancialDate(date);

    let doc = await MealDay.findOne({ date });
    if (!doc) {
      const eligible = await studentResolver.listEligibleOn(date);
      doc = new MealDay({
        date,
        billingPeriod: date.slice(0, 7),
        participantOrder: eligible.map((s) => s.studentId),
      });
    }

    const previous = doc.priceOverrides[mealType] ?? null;
    doc.priceOverrides[mealType] = {
      pricePaise,
      reason: reason?.trim() || null,
    };
    doc.revision += 1;
    doc.changes.push({
      changedAt: new Date(),
      actorRole: actor.role,
      actorEmail: actor.email,
      actorMemberId: actor.memberId ?? null,
      mealType,
      changeKind: 'price',
      from: previous,
      to: { pricePaise, reason: reason?.trim() || null },
      reason: reason?.trim() || null,
    });
    await doc.save();
    invalidateLedgerPeriodCaches(date.slice(0, 7));
    return { changed: true, data: await serializeMealDay(doc.toObject(), date, { user: actor }) };
  },

  async clearPriceOverride(params: { date: string; mealType: MealType; actor: IUser }) {
    const { date, mealType, actor } = params;
    if (!canEditDate({ role: actor.role, targetDate: date })) {
      throw new ForbiddenError('You are only authorized to clear price overrides for today.');
    }
    const doc = await MealDay.findOne({ date });
    if (!doc || !doc.priceOverrides[mealType]) {
      return { changed: false, data: await this.getDay(date, actor) };
    }
    const previous = doc.priceOverrides[mealType];
    doc.priceOverrides[mealType] = null;
    doc.revision += 1;
    doc.changes.push({
      changedAt: new Date(),
      actorRole: actor.role,
      actorEmail: actor.email,
      actorMemberId: actor.memberId ?? null,
      mealType,
      changeKind: 'price',
      from: previous,
      to: null,
      reason: 'Cleared price override',
    });
    await doc.save();
    invalidateLedgerPeriodCaches(date.slice(0, 7));
    return { changed: true, data: await serializeMealDay(doc.toObject(), date, { user: actor }) };
  },
};
