import { PublishedReport, IPublishedReport } from '../models/PublishedReport.js';
import { AuditLog } from '../models/AuditLog.js';
import { HostelFeeRecord } from '../models/HostelFeeRecord.js';
import { MessBillingPeriod } from '../models/MessBillingPeriod.js';
import { OutsideExpense } from '../models/OutsideExpense.js';
import { calculatePeriodAnalytics, DashboardAnalytics } from './analytics.service.js';
import { generateReportPdf, ReportPdfData } from '../utils/pdfGenerator.js';
import { generateReportCsv, ReportCsvData } from '../utils/csvGenerator.js';
import { NotFoundError } from '../utils/errors.js';

export interface ReportListItem {
  billingPeriod: string;
  isPublished: boolean;
  version: number;
  generatedAt: Date;
  publishedAt?: Date;
  totalExpensePaise: number;
  totalBudgetPaise: number;
  isStale?: boolean;
}

export interface DetailedReportResponse {
  report: IPublishedReport | null;
  liveAnalytics?: DashboardAnalytics;
  isPublished: boolean;
  isStale: boolean;
  canPublish: boolean;
}

/**
 * Lists reports.
 * Public users receive only published reports.
 * Super Admin receives all reports, plus un-generated available periods, with stale detection.
 */
export const listReports = async (isSuperAdmin: boolean): Promise<ReportListItem[]> => {
  if (!isSuperAdmin) {
    const published = await PublishedReport.find({ isPublished: true })
      .sort({ billingPeriod: -1 })
      .lean();

    return published.map((r) => ({
      billingPeriod: r.billingPeriod,
      isPublished: true,
      version: r.version,
      generatedAt: r.generatedAt,
      publishedAt: r.publishedAt,
      totalExpensePaise: r.summarySnapshot?.totalExpensePaise || 0,
      totalBudgetPaise: r.summarySnapshot?.totalBudgetPaise || 0,
    }));
  }

  // Super Admin view: find all reports in DB
  const existingReports = await PublishedReport.find().sort({ billingPeriod: -1 });

  // Also collect distinct periods from financial models
  const [hostelPeriods, messPeriods, expensePeriods] = await Promise.all([
    HostelFeeRecord.distinct('billingPeriod'),
    MessBillingPeriod.distinct('billingPeriod'),
    OutsideExpense.distinct('billingPeriod'),
  ]);

  const allPeriodsSet = new Set<string>([
    ...existingReports.map((r) => r.billingPeriod),
    ...hostelPeriods,
    ...messPeriods,
    ...expensePeriods,
  ]);

  const sortedPeriods = Array.from(allPeriodsSet).sort().reverse();
  const reportMap = new Map(existingReports.map((r) => [r.billingPeriod, r]));

  const result: ReportListItem[] = [];

  for (const period of sortedPeriods) {
    const report = reportMap.get(period);
    if (report) {
      // Check if stale by comparing stored snapshot with live total
      let isStale = false;
      try {
        const live = await calculatePeriodAnalytics(period);
        if (live.kpis.totalRecognizedExpenditurePaise !== report.summarySnapshot.totalExpensePaise) {
          isStale = true;
        }
      } catch {
        // If calculation fails, keep default
      }

      result.push({
        billingPeriod: report.billingPeriod,
        isPublished: report.isPublished,
        version: report.version,
        generatedAt: report.generatedAt,
        publishedAt: report.publishedAt,
        totalExpensePaise: report.summarySnapshot.totalExpensePaise,
        totalBudgetPaise: report.summarySnapshot.totalBudgetPaise,
        isStale,
      });
    } else {
      // Available period without a generated report
      result.push({
        billingPeriod: period,
        isPublished: false,
        version: 0,
        generatedAt: new Date(),
        totalExpensePaise: 0,
        totalBudgetPaise: 0,
        isStale: false,
      });
    }
  }

  return result;
};

/**
 * Retrieves report details for a specific billing period.
 */
export const getReportDetails = async (
  billingPeriod: string,
  isSuperAdmin: boolean
): Promise<DetailedReportResponse | null> => {
  const report = await PublishedReport.findOne({ billingPeriod });

  if (!isSuperAdmin) {
    if (!report || !report.isPublished) {
      return null;
    }
    return {
      report,
      isPublished: true,
      isStale: false,
      canPublish: false,
    };
  }

  // Super Admin: always compute live analytics for comparison & preview
  const liveAnalytics = await calculatePeriodAnalytics(billingPeriod);
  const isStale = report
    ? liveAnalytics.kpis.totalRecognizedExpenditurePaise !== report.summarySnapshot.totalExpensePaise
    : false;

  return {
    report,
    liveAnalytics,
    isPublished: report?.isPublished ?? false,
    isStale,
    canPublish: true,
  };
};

/**
 * Builds a summary snapshot object from authoritative analytics.
 */
const buildSummarySnapshot = (analytics: DashboardAnalytics) => ({
  totalExpensePaise: analytics.kpis.totalRecognizedExpenditurePaise,
  hostelAccommodationFeePaise: analytics.kpis.hostelAccommodationChargesPaise,
  totalMessExpensePaise: analytics.kpis.messExpenditurePaise,
  totalOutsideExpensePaise: analytics.kpis.outsideSpendingPaise,
  totalBudgetPaise: analytics.kpis.monthlyBudgetPaise,
  remainingBudgetPaise: analytics.kpis.remainingBudgetPaise || 0,
  budgetUtilizationPct: analytics.kpis.budgetUtilizationPct,
  messBillingMode: analytics.paymentLedger.mess.mode,
  amountChargedPaise: analytics.paymentLedger.totalChargedPaise,
  amountPaidPaise: analytics.paymentLedger.totalPaidPaise,
  outstandingAmountPaise: analytics.paymentLedger.totalOutstandingPaise,
  averageDailySpendingPaise: analytics.kpis.averageDailySpending.amountPaise,
  highestSpendingDayDate: analytics.kpis.highestSpendingDay?.date,
  highestSpendingDayAmountPaise: analytics.kpis.highestSpendingDay?.amountPaise || 0,
  categoryBreakdownPaise: analytics.charts.outsideCategoryBreakdown.reduce(
    (acc, item) => ({ ...acc, [item.category]: item.amountPaise }),
    {}
  ),
  summaryText: `Net monthly spend: ₹${(analytics.kpis.totalRecognizedExpenditurePaise / 100).toFixed(2)}. ${
    analytics.kpis.monthlyBudgetPaise > 0
      ? `Budget utilization: ${analytics.kpis.budgetUtilizationPct.toFixed(1)}%.`
      : 'No budget configured.'
  }`,
});

/**
 * Generates or refreshes a draft report for a billing period.
 */
export const generateDraftReport = async (
  billingPeriod: string,
  adminUser: any,
  notes?: string
): Promise<IPublishedReport> => {
  const analytics = await calculatePeriodAnalytics(billingPeriod);
  const snapshot = buildSummarySnapshot(analytics);

  let report = await PublishedReport.findOne({ billingPeriod });

  if (!report) {
    report = new PublishedReport({
      billingPeriod,
      isPublished: false,
      version: 1,
      generatedAt: new Date(),
      publishedBy: adminUser._id,
      summarySnapshot: snapshot,
      fullAnalyticsSnapshot: analytics,
      notes,
    });
    await report.save();

    await AuditLog.create({
      performedBy: adminUser._id,
      performerEmail: adminUser.email,
      action: 'CREATE',
      entityType: 'billing_period',
      entityId: billingPeriod,
      changesSummary: `Generated draft financial report for ${billingPeriod} (Total: ₹${(snapshot.totalExpensePaise / 100).toFixed(2)})`,
      timestamp: new Date(),
    });
  } else {
    report.generatedAt = new Date();
    report.summarySnapshot = snapshot;
    report.fullAnalyticsSnapshot = analytics;
    if (notes !== undefined) report.notes = notes;
    await report.save();

    await AuditLog.create({
      performedBy: adminUser._id,
      performerEmail: adminUser.email,
      action: 'UPDATE',
      entityType: 'billing_period',
      entityId: billingPeriod,
      changesSummary: `Refreshed financial report draft snapshot for ${billingPeriod}`,
      timestamp: new Date(),
    });
  }

  return report;
};

/**
 * Publishes a report, making it accessible to public visitors.
 */
export const publishReport = async (
  billingPeriod: string,
  adminUser: any,
  notes?: string
): Promise<IPublishedReport> => {
  const analytics = await calculatePeriodAnalytics(billingPeriod);
  const snapshot = buildSummarySnapshot(analytics);

  let report = await PublishedReport.findOne({ billingPeriod });

  if (!report) {
    report = new PublishedReport({
      billingPeriod,
      isPublished: true,
      version: 1,
      generatedAt: new Date(),
      publishedAt: new Date(),
      publishedBy: adminUser._id,
      summarySnapshot: snapshot,
      fullAnalyticsSnapshot: analytics,
      notes,
    });
  } else {
    report.isPublished = true;
    report.version += 1;
    report.publishedAt = new Date();
    report.publishedBy = adminUser._id;
    report.summarySnapshot = snapshot;
    report.fullAnalyticsSnapshot = analytics;
    if (notes !== undefined) report.notes = notes;
  }

  await report.save();

  await AuditLog.create({
    performedBy: adminUser._id,
    performerEmail: adminUser.email,
    action: 'PUBLISH',
    entityType: 'billing_period',
    entityId: billingPeriod,
    changesSummary: `Published monthly financial report for ${billingPeriod} (v${report.version}, Total: ₹${(snapshot.totalExpensePaise / 100).toFixed(2)})`,
    timestamp: new Date(),
  });

  return report;
};

/**
 * Unpublishes an existing report, immediately revoking public access.
 */
export const unpublishReport = async (
  billingPeriod: string,
  adminUser: any
): Promise<IPublishedReport> => {
  const report = await PublishedReport.findOne({ billingPeriod });

  if (!report) {
    throw new NotFoundError(`No report found for billing period '${billingPeriod}'`);
  }

  report.isPublished = false;
  await report.save();

  await AuditLog.create({
    performedBy: adminUser._id,
    performerEmail: adminUser.email,
    action: 'UNPUBLISH',
    entityType: 'billing_period',
    entityId: billingPeriod,
    changesSummary: `Unpublished monthly financial report for ${billingPeriod}; public access revoked`,
    timestamp: new Date(),
  });

  return report;
};

/**
 * Republishes an updated report after underlying records have changed.
 */
export const republishReport = async (
  billingPeriod: string,
  adminUser: any,
  notes?: string
): Promise<IPublishedReport> => {
  return publishReport(billingPeriod, adminUser, notes);
};

/**
 * Fetches the audit trail for a reporting period.
 */
export const getReportAuditHistory = async (billingPeriod: string) => {
  return AuditLog.find({
    entityId: billingPeriod,
    entityType: { $in: ['billing_period', 'published_report'] },
  })
    .sort({ timestamp: -1 })
    .lean();
};

/**
 * Prepares data structure for PDF or CSV export.
 */
const prepareExportData = async (
  billingPeriod: string,
  isSuperAdmin: boolean
): Promise<ReportPdfData | ReportCsvData> => {
  const report = await PublishedReport.findOne({ billingPeriod });

  if (!isSuperAdmin) {
    if (!report || !report.isPublished) {
      throw new NotFoundError(`Published report for ${billingPeriod} was not found or is restricted`);
    }
  }

  let analytics = report?.fullAnalyticsSnapshot;
  if (!analytics) {
    analytics = await calculatePeriodAnalytics(billingPeriod);
  }

  return {
    billingPeriod,
    isPublished: report?.isPublished ?? false,
    version: report?.version ?? 1,
    generatedAt: report?.generatedAt || new Date(),
    publishedAt: report?.publishedAt,
    summarySnapshot: report
      ? typeof (report.summarySnapshot as any).toObject === 'function'
        ? (report.summarySnapshot as any).toObject()
        : report.summarySnapshot
      : buildSummarySnapshot(analytics),
    charts: analytics?.charts,
    observations: analytics?.insights || analytics?.observations,
  };
};

/**
 * Generates the PDF export buffer.
 */
export const exportReportToPdf = async (
  billingPeriod: string,
  isSuperAdmin: boolean
): Promise<Buffer> => {
  const data = await prepareExportData(billingPeriod, isSuperAdmin);
  return generateReportPdf(data);
};

/**
 * Generates the CSV export string.
 */
export const exportReportToCsv = async (
  billingPeriod: string,
  isSuperAdmin: boolean
): Promise<string> => {
  const data = await prepareExportData(billingPeriod, isSuperAdmin);
  return generateReportCsv(data);
};
