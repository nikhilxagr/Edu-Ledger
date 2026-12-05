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
  requireAuthenticatedUser,
  requireAdminOrAbove,
} from '../middleware/auth.middleware.js';
import { analyticsPeriodQuerySchema } from '../validators/budget.validators.js';
import { billingPeriodParamSchema } from '../validators/report.validators.js';

const router = Router();

// Public Dashboard endpoint: accessible without authentication, returns sanitized published aggregate data
router.get(
  '/dashboard',
  validateRequest({ query: analyticsPeriodQuerySchema }),
  getPublicDashboard
);

// Public User Overview & Redirect-Free Exports (sanitized aggregate totals for any billing period)
router.get(
  '/overview',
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

// Public Reports endpoints: strictly restricted to explicitly published reports
router.get('/reports', listPublicReports);

router.get(
  '/reports/:billingPeriod',
  validateRequest({ params: billingPeriodParamSchema }),
  getPublicReport
);

router.get(
  '/reports/:billingPeriod/pdf',
  validateRequest({ params: billingPeriodParamSchema }),
  downloadPublicPdf
);

router.get(
  '/reports/:billingPeriod/csv',
  validateRequest({ params: billingPeriodParamSchema }),
  downloadPublicCsv
);

export const publicRoutes = router;

