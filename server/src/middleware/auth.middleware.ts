import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';
import { verifyAuthToken } from '../services/auth.service.js';
import { User, IUser } from '../models/User.js';
import { UnauthorizedError, ForbiddenError } from '../utils/errors.js';

declare global {
  namespace Express {
    interface Request {
      user?: IUser;
    }
  }
}

/**
 * Extracts authentication token from either signed/HttpOnly cookie or Authorization Bearer header.
 */
export const extractAuthToken = (req: Request): string | null => {
  if (req.cookies && req.cookies[env.COOKIE_NAME]) {
    return req.cookies[env.COOKIE_NAME];
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7).trim();
  }

  return null;
};

/**
 * Middleware requiring a valid authenticated session.
 * Rejects unauthenticated or suspended accounts.
 */
export const requireAuthenticatedUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractAuthToken(req);

    if (!token) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required. Please log in to proceed.',
        },
      });
      return;
    }

    const payload = verifyAuthToken(token);
    if (!payload || !payload.userId) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'Session has expired or is invalid. Please log in again.',
        },
      });
      return;
    }

    const user = await User.findById(payload.userId);
    if (!user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'The authenticated user account was not found.',
        },
      });
      return;
    }

    if (user.status !== 'active') {
      res.status(403).json({
        success: false,
        error: {
          code: 'ACCOUNT_SUSPENDED',
          message: 'Your account is suspended. Please contact the administrator.',
        },
      });
      return;
    }

    // Session revocation verification
    const tokenVersionMismatch =
      payload.tokenVersion !== undefined &&
      user.tokenVersion !== undefined &&
      payload.tokenVersion < user.tokenVersion;

    const sessionRevokedByTimestamp =
      user.sessionsRevokedAt &&
      payload.iat &&
      payload.iat * 1000 < user.sessionsRevokedAt.getTime();

    if (tokenVersionMismatch || sessionRevokedByTimestamp) {
      res.status(401).json({
        success: false,
        error: {
          code: 'SESSION_REVOKED',
          message: 'Your session has been invalidated or revoked. Please log in again.',
        },
      });
      return;
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Middleware strictly enforcing the Super Admin role.
 * Must be executed after requireAuthenticatedUser.
 */
export const requireSuperAdmin = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.',
      },
    });
    return;
  }

  if (req.user.role !== 'super_admin') {
    res.status(403).json({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Access denied: Super Admin privileges are strictly required.',
      },
    });
    return;
  }

  next();
};

/**
 * Optional session extractor: populates req.user when a valid active session exists,
 * otherwise proceeds silently as public viewer.
 */
export const attachOptionalUser = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractAuthToken(req);
    if (!token) return next();
    const payload = verifyAuthToken(token);
    if (!payload?.userId) return next();
    const user = await User.findById(payload.userId);
    if (!user || user.status !== 'active') return next();
    const tokenVersionMismatch =
      payload.tokenVersion !== undefined &&
      user.tokenVersion !== undefined &&
      payload.tokenVersion < user.tokenVersion;
    if (tokenVersionMismatch) return next();
    req.user = user;
  } catch {
    // Graceful fallback to unauthenticated viewer
  }
  next();
};

/**
 * Middleware enforcing Admin or Super Admin role.
 * Must be executed after requireAuthenticatedUser.
 */
export const requireAdminOrAbove = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.',
      },
    });
    return;
  }

  if (req.user.role !== 'super_admin' && req.user.role !== 'admin') {
    res.status(403).json({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Access denied: Admin or Super Admin privileges are required.',
      },
    });
    return;
  }

  next();
};

/**
 * Middleware enforcing an active Member (with linked student identity) or Admin/Super Admin.
 */
export const requireMemberOrAbove = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.',
      },
    });
    return;
  }

  if (req.user.role === 'public_user') {
    res.status(403).json({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Access denied: Member or Administrative account required.',
      },
    });
    return;
  }

  next();
};

/**
 * State-changing CSRF and Origin verification middleware.
 */
export const csrfOriginProtection = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Only enforce on state-changing HTTP methods
  const stateMutatingMethods = ['POST', 'PUT', 'PATCH', 'DELETE'];
  if (!stateMutatingMethods.includes(req.method) || env.NODE_ENV === 'test') {
    return next();
  }

  const origin = req.headers.origin;
  if (!origin) {
    return next();
  }

  const normalizedOrigin = origin.replace(/\/$/, '');
  const normalizedClientOrigin = env.CLIENT_ORIGIN.replace(/\/$/, '');

  const isAllowed =
    normalizedOrigin === normalizedClientOrigin ||
    (env.NODE_ENV !== 'production' &&
      /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(normalizedOrigin));

  if (!isAllowed) {
    res.status(403).json({
      success: false,
      error: {
        code: 'CSRF_ORIGIN_MISMATCH',
        message: 'Request origin is not allowed by CSRF security policy.',
      },
    });
    return;
  }

  next();
};
