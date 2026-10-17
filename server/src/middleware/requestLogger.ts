import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export const requestLogger = (req: Request, res: Response, next: NextFunction): void => {
  // Skip request logging in test environment unless debug level
  if (env.NODE_ENV === 'test' && env.LOG_LEVEL !== 'debug') {
    return next();
  }

  const start = Date.now();
  const requestId = req.id || '-';

  res.on('finish', () => {
    const durationMs = Date.now() - start;
    const statusCode = res.statusCode;
    const logData = {
      requestId,
      method: req.method,
      url: req.originalUrl,
      statusCode,
      durationMs,
      ip: req.ip,
    };

    if (statusCode >= 500) {
      logger.error(`HTTP ${req.method} ${req.originalUrl} ${statusCode} - ${durationMs}ms`, logData);
    } else if (statusCode >= 400) {
      logger.warn(`HTTP ${req.method} ${req.originalUrl} ${statusCode} - ${durationMs}ms`, logData);
    } else {
      logger.info(`HTTP ${req.method} ${req.originalUrl} ${statusCode} - ${durationMs}ms`, logData);
    }
  });

  next();
};
