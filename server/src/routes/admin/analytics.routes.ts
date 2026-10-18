import { Router } from 'express';
import {
  getDashboardAnalytics,
  togglePublishReport,
} from '../../controllers/analytics.controller.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { csrfOriginProtection } from '../../middleware/auth.middleware.js';
import {
  analyticsPeriodQuerySchema,
  publishReportSchema,
} from '../../validators/budget.validators.js';

const router = Router();

router.get(
  '/dashboard',
  validateRequest({ query: analyticsPeriodQuerySchema }),
  getDashboardAnalytics
);

router.post(
  '/publish/:period',
  csrfOriginProtection,
  validateRequest({ body: publishReportSchema }),
  togglePublishReport
);

router.post(
  '/publish',
  csrfOriginProtection,
  validateRequest({ body: publishReportSchema }),
  togglePublishReport
);

export const adminAnalyticsRoutes = router;
