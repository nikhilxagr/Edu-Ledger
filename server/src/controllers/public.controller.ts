import { Request, Response, NextFunction } from 'express';
import { PublishedReport } from '../models/PublishedReport.js';
import * as analyticsService from '../services/analytics.service.js';
import * as reportService from '../services/report.service.js';

export const getPublicDashboard = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const period =
      typeof req.query.period === 'string' && req.query.period.trim()
        ? req.query.period.trim()
        : `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;

    const report = await PublishedReport.findOne({ billingPeriod: period, isPublished: true });

    if (!report) {
      res.status(200).json({
        success: true,
        data: {
          billingPeriod: period,
          isPublished: false,
          message: `Billing period ${period} has not been published yet. Only published cycles are visible to the public.`,
        },
      });
      return;
    }

    const analytics = await analyticsService.calculatePeriodAnalytics(period);

    res.status(200).json({
      success: true,
      data: {
        billingPeriod: analytics.billingPeriod,
        isPublished: true,
        publishedAt: report.publishedAt || analytics.publishedAt,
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
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Sanitized live expense overview for User View (no login required, zero PII/audit logs).
 */
export const getPublicOverview = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const period =
      typeof req.query.period === 'string' && req.query.period.trim()
        ? req.query.period.trim()
        : `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;

    const [report, analytics] = await Promise.all([
      PublishedReport.findOne({ billingPeriod: period, isPublished: true }).lean(),
      analyticsService.calculatePeriodAnalytics(period),
    ]);

    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, private');
    res.status(200).json({
      success: true,
      data: {
        billingPeriod: analytics.billingPeriod,
        isPublished: Boolean(report?.isPublished),
        publishedAt: report?.publishedAt || analytics.publishedAt,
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
      },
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
    res.setHeader('Content-Disposition', `attachment; filename="EduLedger-${billingPeriod}.csv"`);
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
    res.setHeader('Content-Disposition', `attachment; filename="EduLedger-${billingPeriod}.pdf"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, private');
    res.status(200).send(pdfBuffer);
  } catch (error) {
    next(error);
  }
};
