import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction
): void => {
  const requestId = req.id || 'unknown';

  let statusCode = 500;
  let code = 'INTERNAL_SERVER_ERROR';
  let message = 'An unexpected internal server error occurred';
  let details: Array<{ field?: string; issue: string }> | undefined;

  // 1. AppError (operational custom errors) or Error with statusCode
  if (err instanceof AppError || ('statusCode' in err && typeof (err as any).statusCode === 'number')) {
    statusCode = (err as any).statusCode;
    code = (err as any).code || (statusCode === 404 ? 'NOT_FOUND' : statusCode === 409 ? 'CONFLICT' : 'ERROR');
    message = err.message;
    details = (err as any).details;
  }
  // 2. Zod Schema Validation Error
  else if (err instanceof ZodError || err.name === 'ZodError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Request validation failed';
    details = (err.issues || []).map((issue: any) => ({
      field: issue.path.join('.'),
      issue: issue.message,
    }));
  }
  // 3. Body Parser / SyntaxError (malformed JSON)
  else if (err instanceof SyntaxError && 'status' in err && (err as any).status === 400) {
    statusCode = 400;
    code = 'MALFORMED_JSON';
    message = 'Request payload contains malformed JSON';
  }
  // 3. Mongoose Validation Error
  else if (err.name === 'ValidationError') {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Database model validation failed';
    details = Object.keys(err.errors || {}).map((key) => ({
      field: key,
      issue: err.errors[key].message,
    }));
  }
  // 4. Mongoose CastError (e.g. invalid ObjectId)
  else if (err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_IDENTIFIER';
    message = `Invalid format for field '${err.path}'`;
    details = [{ field: err.path, issue: `Cannot cast value to ${err.kind}` }];
  }
  // 5. Mongoose Duplicate Key Error (E11000)
  else if (err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_ENTRY';
    const field = Object.keys(err.keyPattern || {})[0] || 'resource';
    message = `A record with this ${field} already exists`;
    details = [{ field, issue: `Duplicate value constraint violated for ${field}` }];
  }
  // 6. Generic errors
  else if (err instanceof Error) {
    message = env.NODE_ENV === 'production'
      ? 'An unexpected error occurred. Please try again later.'
      : err.message;
  }

  // Structured logging of the error
  logger.error(`[${requestId}] ${req.method} ${req.originalUrl} - ${code} (${statusCode})`, {
    requestId,
    method: req.method,
    url: req.originalUrl,
    statusCode,
    code,
    message: err.message || message,
    stack: env.NODE_ENV !== 'production' ? err.stack : undefined,
  });

  const responsePayload: Record<string, unknown> = {
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      ...(env.NODE_ENV !== 'production' && err.stack ? { stack: err.stack } : {}),
    },
  };

  res.status(statusCode).json(responsePayload);
};
