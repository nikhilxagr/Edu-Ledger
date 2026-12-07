import { Request, Response, NextFunction } from 'express';
import * as analyticsService from '../services/analytics.service.js';
import { AuditLog } from '../models/AuditLog.js';
import { broadcastDomainEvent } from '../socket.js';

export const getDashboardAnalytics = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const period =
      typeof req.query.period === 'string' && req.query.period.trim()
        ? req.query.period.trim()
        : `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;

    const analytics = await analyticsService.calculatePeriodAnalytics(period);

    res.status(200).json({
      success: true,
      data: analytics,
    });
  } catch (error) {
    next(error);
  }
};

export const togglePublishReport = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const period =
      req.params.period ||
      (typeof req.query.period === 'string' ? req.query.period : undefined) ||
      req.body.billingPeriod;

    const { publish } = req.body;

    const result = await analyticsService.togglePublicationStatus(
      String(period),
      Boolean(publish),
      req.user!
    );

    await AuditLog.create({
      performedBy: req.user!._id,
      performerEmail: req.user!.email,
      action: publish ? 'PUBLISH' : 'UNPUBLISH',
      entityType: 'billing_period',
      entityId: String(period),
      changesSummary: `${publish ? 'Published' : 'Unpublished'} financial report for ${period}`,
    });

    broadcastDomainEvent('report:published', {
      billingPeriod: String(period),
      isPublished: Boolean(publish),
    });

    res.status(200).json({
      success: true,
      data: result,
      message: `Report for ${period} ${publish ? 'published to public dashboard' : 'reverted to draft mode'}.`,
    });
  } catch (error) {
    next(error);
  }
};
