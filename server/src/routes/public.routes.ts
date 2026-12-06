import { Router } from 'express';
import {
  getPublicDashboard,
  getPublicOverview,
  downloadPublicOverviewCsv,
  downloadPublicOverviewPdf,
} from '../controllers/public.controller.js';
import {
  listPublicReports,
  getPublicReport,
  downloadPublicPdf,
  downloadPublicCsv,
} from '../controllers/report.controller.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  attachOptionalUser,
  requireAuthenticatedUser,
  requireAdminOrAbove,
} from '../middleware/auth.middleware.js';
import { analyticsPeriodQuerySchema } from '../validators/budget.validators.js';
import { billingPeriodParamSchema } from '../validators/report.validators.js';

const router = Router();

// Public Dashboard endpoint: accessible without authentication, returns current month data for normal users
router.get(
  '/dashboard',
  attachOptionalUser,
  validateRequest({ query: analyticsPeriodQuerySchema }),
  getPublicDashboard
);

// Public User Overview: returns current month data for normal users; any period for admin
router.get(
  '/overview',
  attachOptionalUser,
  validateRequest({ query: analyticsPeriodQuerySchema }),
  getPublicOverview
);

router.get(
  '/overview/:billingPeriod/csv',
  requireAuthenticatedUser,
  requireAdminOrAbove,
  validateRequest({ params: billingPeriodParamSchema }),
  downloadPublicOverviewCsv
);

router.get(
  '/overview/:billingPeriod/pdf',
  requireAuthenticatedUser,
  requireAdminOrAbove,
  validateRequest({ params: billingPeriodParamSchema }),
  downloadPublicOverviewPdf
);

// Reports endpoints: strictly restricted to Admin / Super Admin
router.get('/reports', requireAuthenticatedUser, requireAdminOrAbove, listPublicReports);

router.get(
  '/reports/:billingPeriod',
  requireAuthenticatedUser,
  requireAdminOrAbove,
  validateRequest({ params: billingPeriodParamSchema }),
  getPublicReport
);

router.get(
  '/reports/:billingPeriod/pdf',
  requireAuthenticatedUser,
  requireAdminOrAbove,
  validateRequest({ params: billingPeriodParamSchema }),
  downloadPublicPdf
);

router.get(
  '/reports/:billingPeriod/csv',
  requireAuthenticatedUser,
  requireAdminOrAbove,
  validateRequest({ params: billingPeriodParamSchema }),
  downloadPublicCsv
);

export const publicRoutes = router;

