import { Request, Response, NextFunction } from 'express';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import {
  hashPassword,
  verifyPassword,
  generateAuthToken,
  setAuthCookie,
  clearAuthCookie,
} from '../services/auth.service.js';
import { createSocketTicket } from '../socket.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export const signup = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (
      env.NODE_ENV !== 'test' &&
      process.env.NODE_ENV !== 'test' &&
      env.ALLOW_PUBLIC_SIGNUP !== 'true'
    ) {
      res.status(403).json({
        success: false,
        error: {
          code: 'PUBLIC_SIGNUP_DISABLED',
          message: 'Public registration is disabled. Only administrator login is allowed.',
        },
      });
      return;
    }

    const { displayName, email, password } = req.body;

    const normalizedEmail = email.toLowerCase().trim();

    // Check for existing account with same email
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      res.status(409).json({
        success: false,
        error: {
          code: 'EMAIL_ALREADY_EXISTS',
          message: 'An account with this email address already exists.',
        },
      });
      return;
    }

    // Securely hash password with Argon2id
    const passwordHash = await hashPassword(password);

    // Strictly enforce role as public_user - client-submitted roles are ignored
    const user = await User.create({
      displayName: displayName.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'public_user',
      status: 'active',
    });

    // Generate JWT and set HttpOnly cookie
    const token = generateAuthToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
      memberId: user.memberId ?? null,
      tokenVersion: user.tokenVersion || 0,
    });
    setAuthCookie(res, token);

    // Record audit entry for registration
    try {
      await AuditLog.create({
        performedBy: user._id,
        performerEmail: user.email,
        action: 'CREATE',
        entityType: 'user',
        entityId: user._id.toString(),
        changesSummary: `Public user registered with email: ${user.email}`,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
    } catch (auditErr: any) {
      logger.warn('Failed to record signup audit log', { error: auditErr.message });
    }

    res.status(201).json({
      success: true,
      data: {
        user: user.toSafeJSON(),
        token,
      },
      message: 'Account registered successfully.',
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email address or password.',
        },
      });
      return;
    }

    const isMatch = await verifyPassword(user.passwordHash, password);
    if (!isMatch) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email address or password.',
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

    if (
      env.NODE_ENV !== 'test' &&
      process.env.NODE_ENV !== 'test' &&
      env.ALLOW_PUBLIC_SIGNUP !== 'true' &&
      user.role !== 'super_admin' &&
      user.role !== 'admin'
    ) {
      res.status(403).json({
        success: false,
        error: {
          code: 'ADMIN_ONLY_PORTAL',
          message: 'Only administrator login is enabled.',
        },
      });
      return;
    }

    // Update last login timestamp
    user.lastLoginAt = new Date();
    await user.save();

    const token = generateAuthToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
      memberId: user.memberId ?? null,
      tokenVersion: user.tokenVersion || 0,
    });
    setAuthCookie(res, token);

    res.status(200).json({
      success: true,
      data: {
        user: user.toSafeJSON(),
        token,
      },
      message: 'Logged in successfully.',
    });
  } catch (error) {
    next(error);
  }
};

export const adminLogin = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid administrative credentials.',
        },
      });
      return;
    }

    const isMatch = await verifyPassword(user.passwordHash, password);
    if (!isMatch) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid administrative credentials.',
        },
      });
      return;
    }

    if (user.status !== 'active') {
      res.status(403).json({
        success: false,
        error: {
          code: 'ACCOUNT_SUSPENDED',
          message: 'Your administrative account is suspended.',
        },
      });
      return;
    }

    // Enforce Admin or Super Admin role on admin portal login
    if (user.role !== 'super_admin' && user.role !== 'admin') {
      logger.warn('Non-admin user attempted administrative login', {
        attemptedEmail: normalizedEmail,
        actualRole: user.role,
        ip: req.ip,
      });

      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Access denied: Super Admin credentials required.',
        },
      });
      return;
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = generateAuthToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
      memberId: user.memberId ?? null,
      tokenVersion: user.tokenVersion || 0,
    });
    setAuthCookie(res, token);

    try {
      await AuditLog.create({
        performedBy: user._id,
        performerEmail: user.email,
        action: 'LOGIN',
        entityType: 'user',
        entityId: user._id.toString(),
        changesSummary: `Super Admin authenticated successfully from IP: ${req.ip}`,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
    } catch (auditErr: any) {
      logger.warn('Failed to record admin login audit log', { error: auditErr.message });
    }

    res.status(200).json({
      success: true,
      data: {
        user: user.toSafeJSON(),
        token,
      },
      message: 'Super Admin authentication successful.',
    });
  } catch (error) {
    next(error);
  }
};

export const logout = (_req: Request, res: Response): void => {
  clearAuthCookie(res);
  res.status(200).json({
    success: true,
    data: null,
    message: 'Logged out successfully.',
  });
};

export const getCurrentUser = (req: Request, res: Response): void => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'No active session found.',
      },
    });
    return;
  }

  res.status(200).json({
    success: true,
    data: {
      user: req.user.toSafeJSON(),
    },
  });
};

export const getSocketTicket = (req: Request, res: Response): void => {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
    });
    return;
  }
  const ticket = createSocketTicket(req.user);
  res.status(200).json({
    success: true,
    ticket,
    expiresInSeconds: 60,
  });
};

export const verifyAdminSession = (req: Request, res: Response): void => {
  res.status(200).json({
    success: true,
    data: {
      verified: true,
      role: req.user?.role,
      user: req.user?.toSafeJSON(),
    },
    message: 'Super Admin authorization confirmed.',
  });
};

export const changeOwnPassword = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
      });
      return;
    }

    const { currentPassword, newPassword } = req.body || {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword.length < 8) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Current password and a new password (min 8 characters) are required.',
        },
      });
      return;
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User account not found.' },
      });
      return;
    }

    const valid = await verifyPassword(user.passwordHash, currentPassword);
    if (!valid) {
      res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Current password is incorrect.' },
      });
      return;
    }

    user.passwordHash = await hashPassword(newPassword);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.sessionsRevokedAt = new Date();
    await user.save();

    const token = generateAuthToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
      memberId: user.memberId ?? null,
      tokenVersion: user.tokenVersion,
    });
    setAuthCookie(res, token);

    try {
      await AuditLog.create({
        performedBy: user._id,
        performerEmail: user.email,
        action: 'UPDATE',
        entityType: 'user',
        entityId: user._id.toString(),
        changesSummary: `User ${user.email} changed own password and rotated session version.`,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
    } catch (auditErr: any) {
      logger.warn('Failed to record password change audit log', { error: auditErr.message });
    }

    res.status(200).json({
      success: true,
      data: { user: user.toSafeJSON() },
      message: 'Password updated and other sessions revoked.',
    });
  } catch (error) {
    next(error);
  }
};
