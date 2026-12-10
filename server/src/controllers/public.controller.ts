import { Request, Response, NextFunction } from 'express';
import { PublishedReport } from '../models/PublishedReport.js';
import * as analyticsService from '../services/analytics.service.js';
import * as reportService from '../services/report.service.js';
import { getLogicalMonthInTimeZone } from '../utils/date.js';
import { serverCache } from '../utils/memoryCache.js';

const PUBLIC_CACHE_TTL_MS = 2 * 60 * 1000;

function isAdminRequest(req: Request): boolean {
  return req.user?.role === 'admin' || req.user?.role === 'super_admin';
}

function sanitizePublicAnalytics(
  analytics: Awaited<ReturnType<typeof analyticsService.calculatePeriodAnalytics>>,
  includeConfidential: boolean
) {
  if (includeConfidential) {
    return {
      kpis: analytics.kpis,
      paymentLedger: {
        totalChargedPaise: analytics.paymentLedger.totalChargedPaise,
        totalPaidPaise: analytics.paymentLedger.totalPaidPaise,
        totalOutstandingPaise: analytics.paymentLedger.totalOutstandingPaise,
        hostelStatus: analytics.paymentLedger.hostel.status,
        messMode: analytics.paymentLedger.mess.mode,
      },
      charts: analytics.charts,
      insights: analytics.insights,
      mealBreakdown: analytics.mealBreakdown,
    };
  }

  // Strip confidential hostel room fees, budgets, payment statuses, and debt balances from public responses
  const publicTotalPaise = analytics.kpis.messExpenditurePaise + analytics.kpis.outsideSpendingPaise;
  const publicDailyTrend = analytics.charts.dailyTrend.map((d) => ({
    ...d,
    hostelPaise: 0,
    totalPaise: d.messPaise + d.outsidePaise,
  }));

  const daysInMonth = publicDailyTrend.length;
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
  const publicWeeklySummary = weekRanges
    .filter((w) => w.start <= daysInMonth)
    .map((w) => {
      const endDay = Math.min(w.end, daysInMonth);
      let messPaise = 0;
      let outsidePaise = 0;
      for (let dayNum = w.start; dayNum <= endDay; dayNum++) {
        const item = publicDailyTrend[dayNum - 1];
        if (item) {
          messPaise += item.messPaise;
          outsidePaise += item.outsidePaise;
        }
      }
      return {
        weekNumber: w.weekNumber,
        label: w.label,
        startDate: `${analytics.billingPeriod}-${String(w.start).padStart(2, '0')}`,
        endDate: `${analytics.billingPeriod}-${String(endDay).padStart(2, '0')}`,
        messPaise,
        outsidePaise,
        totalPaise: messPaise + outsidePaise,
      };
    });

  const publicPeakDay = publicDailyTrend.reduce<{
    date: string;
    amountPaise: number;
    breakdown: { hostelPaise: number; messPaise: number; outsidePaise: number };
  } | null>((best, d) => {
    if (d.totalPaise <= 0) return best;
    if (!best || d.totalPaise > best.amountPaise) {
      return {
        date: d.date,
        amountPaise: d.totalPaise,
        breakdown: {
          hostelPaise: 0,
          messPaise: d.messPaise,
          outsidePaise: d.outsidePaise,
        },
      };
    }
    return best;
  }, null);

  return {
    kpis: {
      hostelAccommodationChargesPaise: 0,
      messExpenditurePaise: analytics.kpis.messExpenditurePaise,
      outsideSpendingPaise: analytics.kpis.outsideSpendingPaise,
      totalRecognizedExpenditurePaise: publicTotalPaise,
      monthlyBudgetPaise: 0,
      remainingBudgetPaise: null,
      budgetUtilizationPct: 0,
      isOverBudget: false,
      averageDailySpending: {
        amountPaise: Math.round(publicTotalPaise / Math.max(1, analytics.kpis.averageDailySpending.daysElapsed)),
        daysElapsed: analytics.kpis.averageDailySpending.daysElapsed,
        daysInMonth: analytics.kpis.averageDailySpending.daysInMonth,
        explanation: `Mess + outside average across ${analytics.kpis.averageDailySpending.daysElapsed} elapsed day(s)`,
      },
      highestSpendingDay: publicPeakDay,
    },
    paymentLedger: {
      messMode: analytics.paymentLedger.mess.mode,
    },
    charts: {
      dailyTrend: publicDailyTrend,
      weeklySummary: publicWeeklySummary,
      outsideCategoryBreakdown: analytics.charts.outsideCategoryBreakdown,
      momComparison: {
        previousPeriod: analytics.charts.momComparison.previousPeriod,
        hasPreviousData: false,
        currentTotalPaise: publicTotalPaise,
        previousTotalPaise: 0,
        absoluteChangePaise: 0,
        percentageChange: null,
      },
    },
    insights: [],
    mealBreakdown: analytics.mealBreakdown,
  };
}
function resolveAllowedPeriod(req: Request): string {
  const currentMonth = getLogicalMonthInTimeZone();
  if (!isAdminRequest(req)) return currentMonth;
  return typeof req.query.period === 'string' && req.query.period.trim()
    ? req.query.period.trim()
    : currentMonth;
}

export const getPublicDashboard = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const period = resolveAllowedPeriod(req);
    const includeConfidential = isAdminRequest(req);
    const cacheKey = `public:dashboard:${period}:${includeConfidential ? 'admin' : 'public'}`;

    const data = await serverCache.getOrSet(cacheKey, PUBLIC_CACHE_TTL_MS, async () => {
      const report = await PublishedReport.findOne({ billingPeriod: period, isPublished: true }).lean();

      if (!report) {
        return {
          billingPeriod: period,
          isPublished: false,
          message: `Billing period ${period} has not been published yet. Only published cycles are visible to the public.`,
        };
      }

      const analytics = await analyticsService.calculatePeriodAnalytics(period);
      const payload = sanitizePublicAnalytics(analytics, includeConfidential);

      return {
        billingPeriod: analytics.billingPeriod,
        isPublished: true,
        publishedAt: report.publishedAt || analytics.publishedAt,
        ...payload,
      };
    });

    if (!includeConfidential) {
      res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
    } else {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, private');
    }
    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Sanitized live expense overview for User View (no login required, zero PII/room fees/budgets/audit logs).
 */
export const getPublicOverview = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const period = resolveAllowedPeriod(req);
    const includeConfidential = isAdminRequest(req);
    const cacheKey = `public:overview:${period}:${includeConfidential ? 'admin' : 'public'}`;

    const data = await serverCache.getOrSet(cacheKey, PUBLIC_CACHE_TTL_MS, async () => {
      const [report, analytics] = await Promise.all([
        PublishedReport.findOne({ billingPeriod: period, isPublished: true }).lean(),
        analyticsService.calculatePeriodAnalytics(period),
      ]);
      const payload = sanitizePublicAnalytics(analytics, includeConfidential);

      return {
        billingPeriod: analytics.billingPeriod,
        isPublished: Boolean(report?.isPublished),
        publishedAt: report?.publishedAt || analytics.publishedAt,
        ...payload,
      };
    });

    if (!includeConfidential) {
      res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
    } else {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, private');
    }
    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const downloadPublicOverviewCsv = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const billingPeriod = req.params.billingPeriod as string;
    const csvString = await reportService.exportReportToCsv(billingPeriod, true);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="ExpenseHub-${billingPeriod}.csv"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, private');
    res.status(200).send(csvString);
  } catch (error) {
    next(error);
  }
};

export const downloadPublicOverviewPdf = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const billingPeriod = req.params.billingPeriod as string;
    const pdfBuffer = await reportService.exportReportToPdf(billingPeriod, true);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="ExpenseHub-${billingPeriod}.pdf"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, private');
    res.status(200).send(pdfBuffer);
  } catch (error) {
    next(error);
  }
};
