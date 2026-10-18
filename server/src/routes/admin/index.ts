import { Router } from 'express';
import {
  requireAuthenticatedUser,
  requireSuperAdmin,
} from '../../middleware/auth.middleware.js';
import { adminHostelFeeRoutes } from './hostelFee.routes.js';
import { adminMessRoutes } from './mess.routes.js';
import { adminOutsideExpenseRoutes } from './outsideExpense.routes.js';
import { adminBudgetRoutes } from './budget.routes.js';
import { adminAnalyticsRoutes } from './analytics.routes.js';
import { adminReportRoutes } from './report.routes.js';
import { adminUserRoutes } from './user.routes.js';
import { adminAuditLogRoutes } from './auditLog.routes.js';

const router = Router();

// Mandatory Access Control: Require valid session AND Super Admin role for all administrative endpoints
router.use(requireAuthenticatedUser);
router.use(requireSuperAdmin);

// Mount Administrative Sub-Modules
router.use('/hostel-fees', adminHostelFeeRoutes);
router.use('/mess', adminMessRoutes);
router.use('/outside-expenses', adminOutsideExpenseRoutes);
router.use('/budgets', adminBudgetRoutes);
router.use('/analytics', adminAnalyticsRoutes);
router.use('/reports', adminReportRoutes);
router.use('/users', adminUserRoutes);
router.use('/audit-logs', adminAuditLogRoutes);

export const adminRoutes = router;

