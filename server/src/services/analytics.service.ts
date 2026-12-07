import { HostelFeeRecord } from '../models/HostelFeeRecord.js';
import { MessBillingPeriod } from '../models/MessBillingPeriod.js';
import { MealRecord } from '../models/MealRecord.js';
import { OutsideExpense } from '../models/OutsideExpense.js';
import { MonthlyBudget } from '../models/MonthlyBudget.js';
import { PublishedReport } from '../models/PublishedReport.js';
import { OutsideExpenseCategory } from '../types/index.js';
import { invalidateLedgerPeriodCaches, serverCache } from '../utils/memoryCache.js';

const ANALYTICS_CACHE_TTL_MS = 5 * 60 * 1000;

function execLean<T>(queryOrPromise: T): Promise<Awaited<T>> {
  const q = queryOrPromise as any;
  return q && typeof q.lean === 'function' ? q.lean() : (queryOrPromise as Promise<Awaited<T>>);
}

export interface CategorySummary {
  category: OutsideExpenseCategory;
  name: string;
  amountPaise: number;
  percentage: number;
  count: number;
}

export interface DailyExpenseItem {
  date: string; // "YYYY-MM-DD"
  day: number;
  hostelPaise: number;
  messPaise: number;
  outsidePaise: number;
  totalPaise: number;
  cumulativePaise: number;
}

export interface WeeklySummaryItem {
  weekNumber: number;
  label: string;
  startDate: string;
  endDate: string;
  totalPaise: number;
}

export interface CategoryBudgetVariance {
  category: string;
  limitPaise: number;
  actualPaise: number;
  remainingPaise: number;
  utilizationPct: number;
  status: 'under_budget' | 'warning' | 'exceeded';
}

export interface DashboardAnalytics {
  billingPeriod: string;
  isPublished: boolean;
  publishedAt?: Date;

  // 9 Required KPIs
  kpis: {
    hostelAccommodationChargesPaise: number; // 1
    messExpenditurePaise: number; // 2
    outsideSpendingPaise: number; // 3
    totalRecognizedExpenditurePaise: number; // 4
    monthlyBudgetPaise: number; // 5
    remainingBudgetPaise: number | null; // 6
    budgetUtilizationPct: number; // 7
    isOverBudget: boolean;
    averageDailySpending: {
      // 8
      amountPaise: number;
      daysElapsed: number;
      daysInMonth: number;
      explanation: string;
    };
    highestSpendingDay: {
      // 9
      date: string;
      amountPaise: number;
      breakdown: {
        hostelPaise: number;
        messPaise: number;
        outsidePaise: number;
      };
    } | null;
  };

  // Payment Tracking & Status Ledger
  paymentLedger: {
    totalChargedPaise: number;
    totalPaidPaise: number;
    totalOutstandingPaise: number;
    hostel: {
      chargedPaise: number;
      paidPaise: number;
      outstandingPaise: number;
      status: string;
      paidDate?: Date | string;
      receiptReference?: string;
    };
    mess: {
      mode: 'fixed' | 'per_meal';
      chargedPaise: number;
      paidPaise: number;
      outstandingPaise: number;
      status?: string;
    };
    outside: {
      chargedPaise: number;
      paidPaise: number;
      outstandingPaise: number;
    };
  };

  // Analytics & Visualizations
  charts: {
    dailyTrend: DailyExpenseItem[];
    weeklySummary: WeeklySummaryItem[];
    costCenterBreakdown: {
      hostelPaise: number;
      messPaise: number;
      outsidePaise: number;
    };
    outsideCategoryBreakdown: CategorySummary[];
    categoryBudgetProgress: CategoryBudgetVariance[];
    momComparison: {
      previousPeriod: string;
      hasPreviousData: boolean;
      currentTotalPaise: number;
      previousTotalPaise: number;
      absoluteChangePaise: number;
      percentageChange: number | null;
    };
  };

  // Transparent Deterministic Observations
  insights: string[];

  // Divided meal category summary (Breakfast / Dinner / Other + byDate)
  mealBreakdown?: {
    breakfastPaise: number;
    breakfastCount: number;
    lunchPaise: number;
    lunchCount: number;
    snacksPaise: number;
    snacksCount: number;
    dinnerPaise: number;
    dinnerCount: number;
    byDate: Record<
      string,
      {
        breakfastPaise: number;
        breakfastCount: number;
        dinnerPaise: number;
        dinnerCount: number;
        otherPaise: number;
        otherCount: number;
        totalPaise: number;
        mealCount: number;
      }
    >;
  };
}

export const getPreviousBillingPeriod = (period: string): string => {
  const [yearStr, monthStr] = period.split('-');
  let year = parseInt(yearStr, 10);
  let month = parseInt(monthStr, 10);

  month -= 1;
  if (month < 1) {
    month = 12;
    year -= 1;
  }

  return `${year}-${String(month).padStart(2, '0')}`;
};

export const getDaysInMonth = (year: number, month: number): number => {
  return new Date(year, month, 0).getDate();
};

export const calculatePeriodAnalytics = async (
  billingPeriod: string
): Promise<DashboardAnalytics> => {
  return serverCache.getOrSet(`analytics:${billingPeriod}`, ANALYTICS_CACHE_TTL_MS, () =>
    computePeriodAnalytics(billingPeriod)
  );
};

const computePeriodAnalytics = async (
  billingPeriod: string
): Promise<DashboardAnalytics> => {
  const [yearStr, monthStr] = billingPeriod.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const daysInMonth = getDaysInMonth(year, month);

  // Timezone & Day Elapsed Calculation
  const now = new Date();
  const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  let daysElapsed = daysInMonth;
  if (billingPeriod === currentPeriod) {
    daysElapsed = Math.max(1, Math.min(now.getDate(), daysInMonth));
  } else if (billingPeriod > currentPeriod) {
    daysElapsed = 1;
  }

  const previousPeriod = getPreviousBillingPeriod(billingPeriod);

  // Fetch all period documents & previous-period documents in parallel using .lean()
  const [
    hostelRecord,
    messPeriod,
    mealRecords,
    outsideExpenses,
    budgetRecord,
    prevHostel,
    prevMess,
    prevOutside,
    prevMeals,
  ] = await Promise.all([
    execLean(HostelFeeRecord.findOne({ billingPeriod })),
    execLean(MessBillingPeriod.findOne({ billingPeriod })),
    execLean(MealRecord.find({ billingPeriod })),
    execLean(OutsideExpense.find({ billingPeriod })),
    execLean(MonthlyBudget.findOne({ billingPeriod })),
    execLean(HostelFeeRecord.findOne({ billingPeriod: previousPeriod })),
    execLean(MessBillingPeriod.findOne({ billingPeriod: previousPeriod })),
    execLean(OutsideExpense.find({ billingPeriod: previousPeriod })),
    execLean(
      MealRecord.find({
        billingPeriod: previousPeriod,
        isChargeable: true,
        attended: true,
      })
    ),
  ]);

  // 1. Hostel Accommodation Fee
  const hostelChargedPaise = hostelRecord ? hostelRecord.amountPaise : 260000; // Baseline ₹2,600
  const hostelStatus = hostelRecord ? hostelRecord.status : 'pending';
  const hostelPaidPaise = hostelStatus === 'paid' ? hostelChargedPaise : 0;
  const hostelOutstandingPaise =
    hostelStatus === 'paid' || hostelStatus === 'waived' ? 0 : hostelChargedPaise;
  const hostelRecognizedExpensePaise = hostelChargedPaise;

  // 2. Hostel Mess Billing
  const messMode: 'fixed' | 'per_meal' = messPeriod
    ? messPeriod.billingMode
    : mealRecords.some((m) => m.isChargeable)
    ? 'per_meal'
    : 'fixed';
  let messRecognizedExpensePaise = 0;
  let messPaidPaise = 0;
  let messOutstandingPaise = 0;
  let messStatus: string | undefined = undefined;

  if (messMode === 'fixed') {
    messRecognizedExpensePaise = messPeriod?.fixedFeePaise || 0;
    messStatus = messPeriod?.fixedPaymentStatus || 'pending';
    messPaidPaise = messStatus === 'paid' ? messRecognizedExpensePaise : 0;
    messOutstandingPaise =
      messStatus === 'paid' || messStatus === 'waived' ? 0 : messRecognizedExpensePaise;
  } else {
    // Mode is per_meal: sum of attended chargeable meals
    const chargeableMeals = mealRecords.filter((m) => m.isChargeable && m.attended);
    messRecognizedExpensePaise = chargeableMeals.reduce((sum, m) => sum + (m.costPaise || 0), 0);
    messPaidPaise = messRecognizedExpensePaise; // Dynamic meal bills are recognized upon consumption
    messOutstandingPaise = 0;
    messStatus = 'settled';
  }

  // 3. Outside Spending
  const outsideRecognizedExpensePaise = outsideExpenses.reduce(
    (sum, e) => sum + e.amountPaise,
    0
  );
  const outsideChargedPaise = outsideRecognizedExpensePaise;
  const outsidePaidPaise = outsideRecognizedExpensePaise; // Point-of-purchase settled
  const outsideOutstandingPaise = 0;

  // Category breakdown for outside spending
  const CATEGORY_NAMES: Record<OutsideExpenseCategory, string> = {
    restaurants: 'Restaurants & Canteen',
    street_food: 'Street Food & Chai',
    online_order: 'Online Food Delivery',
    snacks: 'Snacks & Munchies',
    groceries: 'Fruits & Groceries',
    beverages: 'Coffee & Beverages',
    other: 'Stationery & Miscellaneous',
  };

  const categoryTotals: Record<OutsideExpenseCategory, { amountPaise: number; count: number }> = {
    restaurants: { amountPaise: 0, count: 0 },
    street_food: { amountPaise: 0, count: 0 },
    online_order: { amountPaise: 0, count: 0 },
    snacks: { amountPaise: 0, count: 0 },
    groceries: { amountPaise: 0, count: 0 },
    beverages: { amountPaise: 0, count: 0 },
    other: { amountPaise: 0, count: 0 },
  };

  outsideExpenses.forEach((exp) => {
    if (categoryTotals[exp.category]) {
      categoryTotals[exp.category].amountPaise += exp.amountPaise;
      categoryTotals[exp.category].count += 1;
    }
  });

  const outsideCategoryBreakdown: CategorySummary[] = Object.entries(categoryTotals).map(
    ([catKey, val]) => {
      const category = catKey as OutsideExpenseCategory;
      const percentage =
        outsideRecognizedExpensePaise > 0
          ? Math.round((val.amountPaise / outsideRecognizedExpensePaise) * 1000) / 10
          : 0;
      return {
        category,
        name: CATEGORY_NAMES[category],
        amountPaise: val.amountPaise,
        percentage,
        count: val.count,
      };
    }
  );

  // 4. Total Recognized Expenditure
  const totalRecognizedExpenditurePaise =
    hostelRecognizedExpensePaise + messRecognizedExpensePaise + outsideRecognizedExpensePaise;

  const totalChargedPaise =
    hostelChargedPaise + messRecognizedExpensePaise + outsideChargedPaise;
  const totalPaidPaise = hostelPaidPaise + messPaidPaise + outsidePaidPaise;
  const totalOutstandingPaise =
    hostelOutstandingPaise + messOutstandingPaise + outsideOutstandingPaise;

  // 5. Monthly Budget & Utilization
  const monthlyBudgetPaise = budgetRecord?.totalBudgetPaise || 0;

  let remainingBudgetPaise: number | null = null;
  let budgetUtilizationPct = 0;
  let isOverBudget = false;

  if (monthlyBudgetPaise > 0) {
    remainingBudgetPaise = monthlyBudgetPaise - totalRecognizedExpenditurePaise;
    budgetUtilizationPct =
      Math.round((totalRecognizedExpenditurePaise / monthlyBudgetPaise) * 1000) / 10;
    isOverBudget = totalRecognizedExpenditurePaise > monthlyBudgetPaise;
  }

  // Category Budget Progress
  const categoryBudgetProgress: CategoryBudgetVariance[] = [];
  if (budgetRecord?.categoryBudgetsPaise) {
    const limits = budgetRecord.categoryBudgetsPaise;
    const catMappings: Array<{
      key: keyof typeof limits;
      name: string;
      actual: number;
    }> = [
      {
        key: 'hostelAccommodationPaise',
        name: 'Hostel Accommodation',
        actual: hostelRecognizedExpensePaise,
      },
      {
        key: 'hostelMessPaise',
        name: 'Hostel Mess',
        actual: messRecognizedExpensePaise,
      },
      {
        key: 'restaurantsPaise',
        name: 'Restaurants & Canteen',
        actual: categoryTotals.restaurants.amountPaise,
      },
      {
        key: 'streetFoodPaise',
        name: 'Street Food & Chai',
        actual: categoryTotals.street_food.amountPaise,
      },
      {
        key: 'onlineOrderPaise',
        name: 'Online Food Orders',
        actual: categoryTotals.online_order.amountPaise,
      },
      {
        key: 'snacksPaise',
        name: 'Snacks & Munchies',
        actual: categoryTotals.snacks.amountPaise,
      },
      {
        key: 'groceriesPaise',
        name: 'Fruits & Groceries',
        actual: categoryTotals.groceries.amountPaise,
      },
      {
        key: 'beveragesPaise',
        name: 'Beverages',
        actual: categoryTotals.beverages.amountPaise,
      },
      {
        key: 'otherPaise',
        name: 'Other & Supplies',
        actual: categoryTotals.other.amountPaise,
      },
    ];

    catMappings.forEach(({ key, name, actual }) => {
      const limitPaise = limits[key];
      if (limitPaise !== undefined && limitPaise > 0) {
        const remainingPaise = limitPaise - actual;
        const utilizationPct = Math.round((actual / limitPaise) * 1000) / 10;
        const status: 'under_budget' | 'warning' | 'exceeded' =
          actual > limitPaise ? 'exceeded' : utilizationPct >= 80 ? 'warning' : 'under_budget';

        categoryBudgetProgress.push({
          category: name,
          limitPaise,
          actualPaise: actual,
          remainingPaise,
          utilizationPct,
          status,
        });
      }
    });
  }

  // 6. Average Daily Spending
  const averageDailyPaise = Math.round(totalRecognizedExpenditurePaise / daysElapsed);
  const averageDailyExplanation = `Total recognized expenditure (₹${(totalRecognizedExpenditurePaise / 100).toFixed(2)}) divided by ${daysElapsed} elapsed days in ${billingPeriod} (${daysInMonth} total calendar days)`;

  // 7. Daily Spending Trend & Highest Spending Day
  const dailySpendMap: Record<
    string,
    { hostelPaise: number; messPaise: number; outsidePaise: number }
  > = {};

  for (let d = 1; d <= daysInMonth; d++) {
    const dayStr = String(d).padStart(2, '0');
    const dateStr = `${billingPeriod}-${dayStr}`;
    dailySpendMap[dateStr] = {
      hostelPaise: 0,
      messPaise: 0,
      outsidePaise: 0,
    };
  }

  // Day 1 allocation for monthly accommodation charges
  const day1Date = `${billingPeriod}-01`;
  if (dailySpendMap[day1Date]) {
    dailySpendMap[day1Date].hostelPaise = hostelRecognizedExpensePaise;
    if (messMode === 'fixed') {
      // In fixed mode, fixed monthly dining fee is recognized on day 1
      dailySpendMap[day1Date].messPaise = messRecognizedExpensePaise;
    }
  }

  // Add individual meal costs (if per_meal mode) & compute divided meal breakdown
  const mealBreakdown: NonNullable<DashboardAnalytics['mealBreakdown']> = {
    breakfastPaise: 0,
    breakfastCount: 0,
    lunchPaise: 0,
    lunchCount: 0,
    snacksPaise: 0,
    snacksCount: 0,
    dinnerPaise: 0,
    dinnerCount: 0,
    byDate: {},
  };

  mealRecords.forEach((m) => {
    if (!m.attended) return;
    const cost = m.isChargeable ? m.costPaise || 0 : 0;

    if (messMode === 'per_meal' && m.isChargeable && dailySpendMap[m.date]) {
      dailySpendMap[m.date].messPaise += cost;
    }

    if (!mealBreakdown.byDate[m.date]) {
      mealBreakdown.byDate[m.date] = {
        breakfastPaise: 0,
        breakfastCount: 0,
        dinnerPaise: 0,
        dinnerCount: 0,
        otherPaise: 0,
        otherCount: 0,
        totalPaise: 0,
        mealCount: 0,
      };
    }

    const dayEntry = mealBreakdown.byDate[m.date];
    dayEntry.totalPaise += cost;
    dayEntry.mealCount += 1;

    if (m.mealType === 'breakfast') {
      mealBreakdown.breakfastPaise += cost;
      mealBreakdown.breakfastCount += 1;
      dayEntry.breakfastPaise += cost;
      dayEntry.breakfastCount += 1;
    } else if (m.mealType === 'dinner') {
      mealBreakdown.dinnerPaise += cost;
      mealBreakdown.dinnerCount += 1;
      dayEntry.dinnerPaise += cost;
      dayEntry.dinnerCount += 1;
    } else if (m.mealType === 'lunch') {
      mealBreakdown.lunchPaise += cost;
      mealBreakdown.lunchCount += 1;
      dayEntry.otherPaise += cost;
      dayEntry.otherCount += 1;
    } else {
      mealBreakdown.snacksPaise += cost;
      mealBreakdown.snacksCount += 1;
      dayEntry.otherPaise += cost;
      dayEntry.otherCount += 1;
    }
  });

  // Add outside expenditures
  outsideExpenses.forEach((exp) => {
    if (dailySpendMap[exp.date]) {
      dailySpendMap[exp.date].outsidePaise += exp.amountPaise;
    }
  });

  const dailyTrend: DailyExpenseItem[] = [];
  let runningCumulative = 0;
  let maxDayDate = '';
  let maxDayTotal = -1;
  let maxDayBreakdown = { hostelPaise: 0, messPaise: 0, outsidePaise: 0 };

  for (let d = 1; d <= daysInMonth; d++) {
    const dayStr = String(d).padStart(2, '0');
    const dateStr = `${billingPeriod}-${dayStr}`;
    const dayData = dailySpendMap[dateStr] || { hostelPaise: 0, messPaise: 0, outsidePaise: 0 };
    const dayTotal = dayData.hostelPaise + dayData.messPaise + dayData.outsidePaise;
    runningCumulative += dayTotal;

    dailyTrend.push({
      date: dateStr,
      day: d,
      hostelPaise: dayData.hostelPaise,
      messPaise: dayData.messPaise,
      outsidePaise: dayData.outsidePaise,
      totalPaise: dayTotal,
      cumulativePaise: runningCumulative,
    });

    if (dayTotal > maxDayTotal) {
      maxDayTotal = dayTotal;
      maxDayDate = dateStr;
      maxDayBreakdown = dayData;
    }
  }

  const highestSpendingDay =
    maxDayTotal > 0
      ? {
          date: maxDayDate,
          amountPaise: maxDayTotal,
          breakdown: maxDayBreakdown,
        }
      : null;

  // 8. Weekly Summary
  const weeklySummary: WeeklySummaryItem[] = [];
  const weekRanges = [
    { weekNumber: 1, start: 1, end: 7, label: 'Week 1 (1st - 7th)' },
    { weekNumber: 2, start: 8, end: 14, label: 'Week 2 (8th - 14th)' },
    { weekNumber: 3, start: 15, end: 21, label: 'Week 3 (15th - 21st)' },
    { weekNumber: 4, start: 22, end: 28, label: 'Week 4 (22nd - 28th)' },
    {
      weekNumber: 5,
      start: 29,
      end: daysInMonth,
      label: `Week 5 (29th - ${daysInMonth}th)`,
    },
  ];

  weekRanges.forEach((w) => {
    if (w.start <= daysInMonth) {
      const endDay = Math.min(w.end, daysInMonth);
      let weekTotal = 0;
      for (let dayNum = w.start; dayNum <= endDay; dayNum++) {
        const item = dailyTrend[dayNum - 1];
        if (item) weekTotal += item.totalPaise;
      }
      weeklySummary.push({
        weekNumber: w.weekNumber,
        label: w.label,
        startDate: `${billingPeriod}-${String(w.start).padStart(2, '0')}`,
        endDate: `${billingPeriod}-${String(endDay).padStart(2, '0')}`,
        totalPaise: weekTotal,
      });
    }
  });

  // 9. Month-over-Month Comparison (already fetched in parallel above)
  const hasPreviousData = !!(prevHostel || prevMess || prevOutside.length > 0);
  let previousTotalPaise = 0;
  let absoluteChangePaise = 0;
  let percentageChange: number | null = null;

  if (hasPreviousData) {
    const prevHostelPaise = prevHostel ? prevHostel.amountPaise : 260000;
    let prevMessPaise = 0;
    if (prevMess?.billingMode === 'fixed') {
      prevMessPaise = prevMess.fixedFeePaise || 0;
    } else if (prevMess) {
      prevMessPaise = prevMeals.reduce((sum, m) => sum + (m.costPaise || 0), 0);
    }
    const prevOutsidePaise = prevOutside.reduce((sum, e) => sum + e.amountPaise, 0);

    previousTotalPaise = prevHostelPaise + prevMessPaise + prevOutsidePaise;
    absoluteChangePaise = totalRecognizedExpenditurePaise - previousTotalPaise;
    if (previousTotalPaise > 0) {
      percentageChange =
        Math.round(((totalRecognizedExpenditurePaise - previousTotalPaise) / previousTotalPaise) * 1000) / 10;
    }
  }

  // 10. Transparent Deterministic Spending Insights
  const insights: string[] = [];

  if (monthlyBudgetPaise > 0) {
    if (isOverBudget && remainingBudgetPaise !== null) {
      insights.push(
        `Monthly expenditure of ₹${(totalRecognizedExpenditurePaise / 100).toFixed(2)} exceeded the established budget of ₹${(monthlyBudgetPaise / 100).toFixed(2)} by ₹${(Math.abs(remainingBudgetPaise) / 100).toFixed(2)} (${budgetUtilizationPct}% utilization).`
      );
    } else if (remainingBudgetPaise !== null) {
      insights.push(
        `Expenditure is within target at ${budgetUtilizationPct}% budget utilization with ₹${(remainingBudgetPaise / 100).toFixed(2)} remaining buffer.`
      );
    }
  } else {
    insights.push(
      `No monthly budget is configured for ${billingPeriod}. Configure a spending ceiling under Admin > Budgets.`
    );
  }

  if (hasPreviousData && percentageChange !== null) {
    if (percentageChange > 0) {
      insights.push(
        `Overall expenditure is ${percentageChange}% higher than previous cycle (${previousPeriod}) with a net increase of ₹${(absoluteChangePaise / 100).toFixed(2)}.`
      );
    } else if (percentageChange < 0) {
      insights.push(
        `Overall expenditure is ${Math.abs(percentageChange)}% lower than previous cycle (${previousPeriod}) with savings of ₹${(Math.abs(absoluteChangePaise) / 100).toFixed(2)}.`
      );
    } else {
      insights.push(
        `Expenditure exactly matches the previous cycle (${previousPeriod}) at ₹${(totalRecognizedExpenditurePaise / 100).toFixed(2)}.`
      );
    }
  }

  // Find dominant outside spending category
  const activeOutsideCategories = outsideCategoryBreakdown.filter((c) => c.amountPaise > 0);
  if (activeOutsideCategories.length > 0) {
    const dominant = activeOutsideCategories.reduce((max, c) =>
      c.amountPaise > max.amountPaise ? c : max
    );
    insights.push(
      `Largest outside spending category is ${dominant.name} at ₹${(dominant.amountPaise / 100).toFixed(2)} (${dominant.percentage}% of outside spend).`
    );
  }

  if (highestSpendingDay) {
    insights.push(
      `Peak expenditure occurred on ${highestSpendingDay.date} with ₹${(highestSpendingDay.amountPaise / 100).toFixed(2)} recognized.`
    );
  }

  // 11. Publication Status
  const publishedReport = await PublishedReport.findOne({ billingPeriod });
  const isPublished = !!publishedReport?.isPublished;
  const publishedAt = publishedReport?.publishedAt;

  return {
    billingPeriod,
    isPublished,
    publishedAt,
    kpis: {
      hostelAccommodationChargesPaise: hostelRecognizedExpensePaise,
      messExpenditurePaise: messRecognizedExpensePaise,
      outsideSpendingPaise: outsideRecognizedExpensePaise,
      totalRecognizedExpenditurePaise,
      monthlyBudgetPaise,
      remainingBudgetPaise,
      budgetUtilizationPct,
      isOverBudget,
      averageDailySpending: {
        amountPaise: averageDailyPaise,
        daysElapsed,
        daysInMonth,
        explanation: averageDailyExplanation,
      },
      highestSpendingDay,
    },
    paymentLedger: {
      totalChargedPaise,
      totalPaidPaise,
      totalOutstandingPaise,
      hostel: {
        chargedPaise: hostelChargedPaise,
        paidPaise: hostelPaidPaise,
        outstandingPaise: hostelOutstandingPaise,
        status: hostelStatus,
        paidDate: hostelRecord?.paidDate,
        receiptReference: hostelRecord?.receiptReference,
      },
      mess: {
        mode: messMode,
        chargedPaise: messRecognizedExpensePaise,
        paidPaise: messPaidPaise,
        outstandingPaise: messOutstandingPaise,
        status: messStatus,
      },
      outside: {
        chargedPaise: outsideChargedPaise,
        paidPaise: outsidePaidPaise,
        outstandingPaise: outsideOutstandingPaise,
      },
    },
    charts: {
      dailyTrend,
      weeklySummary,
      costCenterBreakdown: {
        hostelPaise: hostelRecognizedExpensePaise,
        messPaise: messRecognizedExpensePaise,
        outsidePaise: outsideRecognizedExpensePaise,
      },
      outsideCategoryBreakdown,
      categoryBudgetProgress,
      momComparison: {
        previousPeriod,
        hasPreviousData,
        currentTotalPaise: totalRecognizedExpenditurePaise,
        previousTotalPaise,
        absoluteChangePaise,
        percentageChange,
      },
    },
    insights,
    mealBreakdown,
  };
};

export const togglePublicationStatus = async (
  billingPeriod: string,
  publish: boolean,
  adminUser: any
): Promise<{ billingPeriod: string; isPublished: boolean; publishedAt?: Date }> => {
  const analytics = await calculatePeriodAnalytics(billingPeriod);

  let report = await PublishedReport.findOne({ billingPeriod });
  if (!report) {
    report = new PublishedReport({
      billingPeriod,
      isPublished: publish,
      publishedAt: publish ? new Date() : undefined,
      publishedBy: adminUser._id,
      version: 1,
      summarySnapshot: {
        totalExpensePaise: analytics.kpis.totalRecognizedExpenditurePaise,
        hostelAccommodationFeePaise: analytics.kpis.hostelAccommodationChargesPaise,
        totalMessExpensePaise: analytics.kpis.messExpenditurePaise,
        totalOutsideExpensePaise: analytics.kpis.outsideSpendingPaise,
        totalBudgetPaise: analytics.kpis.monthlyBudgetPaise,
        remainingBudgetPaise: analytics.kpis.remainingBudgetPaise || 0,
        messBillingMode: analytics.paymentLedger.mess.mode,
        categoryBreakdownPaise: analytics.charts.outsideCategoryBreakdown.reduce(
          (acc, item) => ({ ...acc, [item.category]: item.amountPaise }),
          {}
        ),
      },
    });
  } else {
    report.isPublished = publish;
    if (publish) {
      report.publishedAt = new Date();
      report.publishedBy = adminUser._id;
      report.version += 1;
    }
    report.summarySnapshot = {
      totalExpensePaise: analytics.kpis.totalRecognizedExpenditurePaise,
      hostelAccommodationFeePaise: analytics.kpis.hostelAccommodationChargesPaise,
      totalMessExpensePaise: analytics.kpis.messExpenditurePaise,
      totalOutsideExpensePaise: analytics.kpis.outsideSpendingPaise,
      totalBudgetPaise: analytics.kpis.monthlyBudgetPaise,
      remainingBudgetPaise: analytics.kpis.remainingBudgetPaise || 0,
      messBillingMode: analytics.paymentLedger.mess.mode,
      categoryBreakdownPaise: analytics.charts.outsideCategoryBreakdown.reduce(
        (acc, item) => ({ ...acc, [item.category]: item.amountPaise }),
        {}
      ),
    };
  }

  await report.save();
  invalidateLedgerPeriodCaches(billingPeriod);

  return {
    billingPeriod: report.billingPeriod,
    isPublished: report.isPublished,
    publishedAt: report.publishedAt,
  };
};
