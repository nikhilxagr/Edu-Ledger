import { Router } from 'express';
import {
  signup,
  login,
  adminLogin,
  logout,
  getCurrentUser,
  verifyAdminSession,
  changeOwnPassword,
  getSocketTicket,
} from '../controllers/auth.controller.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  requireAuthenticatedUser,
  requireSuperAdmin,
  csrfOriginProtection,
} from '../middleware/auth.middleware.js';
import { authRateLimiter } from '../config/rateLimit.js';
import { signupSchema, loginSchema } from '../validators/auth.validators.js';

const router = Router();

// Public Authentication Routes (Rate-limited, input-validated)
router.post(
  '/signup',
  authRateLimiter,
  csrfOriginProtection,
  validateRequest({ body: signupSchema }),
  signup
);

router.post(
  '/login',
  authRateLimiter,
  csrfOriginProtection,
  validateRequest({ body: loginSchema }),
  login
);

router.post(
  '/admin/login',
  authRateLimiter,
  csrfOriginProtection,
  validateRequest({ body: loginSchema }),
  adminLogin
);

router.post('/logout', csrfOriginProtection, logout);

// Authenticated User Profile Route
router.get('/me', requireAuthenticatedUser, getCurrentUser);

// Short-lived Socket.IO authentication ticket
router.get('/socket-ticket', requireAuthenticatedUser, getSocketTicket);

// Self-service password change (rotates tokenVersion & cookie)
router.post('/password', csrfOriginProtection, requireAuthenticatedUser, changeOwnPassword);

// Protected Super Admin Verification Probe
router.get('/admin/verify', requireAuthenticatedUser, requireSuperAdmin, verifyAdminSession);

export const authRoutes = router;
