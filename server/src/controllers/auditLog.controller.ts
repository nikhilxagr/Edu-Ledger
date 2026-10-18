import { Request, Response, NextFunction } from 'express';
import * as auditLogService from '../services/auditLog.service.js';
import {
  listAuditLogsQuerySchema,
  auditLogIdParamSchema,
} from '../validators/auditLog.validators.js';

export const listAuditLogs = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const validatedQuery = listAuditLogsQuerySchema.parse(req.query);
    const result = await auditLogService.listAuditLogs(validatedQuery);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getAuditLogById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { logId } = auditLogIdParamSchema.parse(req.params);
    const log = await auditLogService.getAuditLogById(logId);

    res.status(200).json({
      success: true,
      data: log,
    });
  } catch (error) {
    next(error);
  }
};

export const getAuditStats = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const stats = await auditLogService.getAuditStats();

    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
};
