import { Request, Response, NextFunction } from 'express';
import { PublishedReport } from '../models/PublishedReport.js';
import * as analyticsService from '../services/analytics.service.js';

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

    // Verify if this period is marked published
    const report = await PublishedReport.findOne({ billingPeriod: period, isPublished: true });

    if (!report) {
      // Draft / unpublished cycle: return safe draft status without private data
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

    // Return sanitized public analytics (zero student personal data, zero private audit logs)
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
      },
    });
  } catch (error) {
    next(error);
  }
};
