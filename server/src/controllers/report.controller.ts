import { Request, Response, NextFunction } from 'express';
import * as reportService from '../services/report.service.js';
import { broadcastDomainEvent } from '../socket.js';
import { invalidateLedgerPeriodCaches } from '../utils/memoryCache.js';

// ==========================================
// PUBLIC REPORT ENDPOINTS
// ==========================================

export const listPublicReports = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const reports = await reportService.listReports(false);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, private');
    res.status(200).json({
      success: true,
      data: reports,
    });
  } catch (error) {
    next(error);
  }
};

export const getPublicReport = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const billingPeriod = req.params.billingPeriod as string;
    const result = await reportService.getReportDetails(billingPeriod, false);

    if (!result || !result.isPublished) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, private');
      res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: `Published financial report for period '${billingPeriod}' not found.`,
        },
      });
      return;
    }

    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, private');
    res.status(200).json({
      success: true,
      data: result.report,
    });
  } catch (error) {
    next(error);
  }
};

export const downloadPublicPdf = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const billingPeriod = req.params.billingPeriod as string;
    const pdfBuffer = await reportService.exportReportToPdf(billingPeriod, false);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="student-spend-report-${billingPeriod}.pdf"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, private');
    res.status(200).send(pdfBuffer);
  } catch (error) {
    next(error);
  }
};

export const downloadPublicCsv = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const billingPeriod = req.params.billingPeriod as string;
    const csvString = await reportService.exportReportToCsv(billingPeriod, false);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="student-spend-report-${billingPeriod}.csv"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, private');
    res.status(200).send(csvString);
  } catch (error) {
    next(error);
  }
};

// ==========================================
// SUPER ADMIN REPORT ENDPOINTS
// ==========================================

export const listAdminReports = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const reports = await reportService.listReports(true);
    res.status(200).json({
      success: true,
      data: reports,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminReport = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const billingPeriod = req.params.billingPeriod as string;
    const details = await reportService.getReportDetails(billingPeriod, true);

    res.status(200).json({
      success: true,
      data: details,
    });
  } catch (error) {
    next(error);
  }
};

export const generateReport = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { billingPeriod, notes } = req.body;
    const report = await reportService.generateDraftReport(billingPeriod, (req as any).user, notes);

    res.status(201).json({
      success: true,
      data: report,
      message: `Draft report for ${billingPeriod} generated successfully`,
    });
  } catch (error) {
    next(error);
  }
};

export const publishReport = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const billingPeriod = req.params.billingPeriod as string;
    const { notes } = req.body || {};
    const report = await reportService.publishReport(billingPeriod, (req as any).user, notes);
    invalidateLedgerPeriodCaches(billingPeriod);
    broadcastDomainEvent('report:published', { billingPeriod, isPublished: true });

    res.status(200).json({
      success: true,
      data: report,
      message: `Report for ${billingPeriod} published successfully`,
    });
  } catch (error) {
    next(error);
  }
};

export const unpublishReport = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const billingPeriod = req.params.billingPeriod as string;
    const report = await reportService.unpublishReport(billingPeriod, (req as any).user);
    invalidateLedgerPeriodCaches(billingPeriod);
    broadcastDomainEvent('report:published', { billingPeriod, isPublished: false });

    res.status(200).json({
      success: true,
      data: report,
      message: `Report for ${billingPeriod} unpublished successfully; public access revoked`,
    });
  } catch (error) {
    next(error);
  }
};

export const republishReport = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const billingPeriod = req.params.billingPeriod as string;
    const { notes } = req.body || {};
    const report = await reportService.republishReport(billingPeriod, (req as any).user, notes);
    invalidateLedgerPeriodCaches(billingPeriod);
    broadcastDomainEvent('report:published', { billingPeriod, isPublished: true });

    res.status(200).json({
      success: true,
      data: report,
      message: `Report for ${billingPeriod} republished with latest financial figures`,
    });
  } catch (error) {
    next(error);
  }
};

export const downloadAdminPdf = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const billingPeriod = req.params.billingPeriod as string;
    const pdfBuffer = await reportService.exportReportToPdf(billingPeriod, true);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="student-spend-report-${billingPeriod}.pdf"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, private');
    res.status(200).send(pdfBuffer);
  } catch (error) {
    next(error);
  }
};

export const downloadAdminCsv = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const billingPeriod = req.params.billingPeriod as string;
    const csvString = await reportService.exportReportToCsv(billingPeriod, true);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="student-spend-report-${billingPeriod}.csv"`);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, private');
    res.status(200).send(csvString);
  } catch (error) {
    next(error);
  }
};

export const getAdminReportHistory = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const billingPeriod = req.params.billingPeriod as string;
    const history = await reportService.getReportAuditHistory(billingPeriod);

    res.status(200).json({
      success: true,
      data: history,
    });
  } catch (error) {
    next(error);
  }
};
