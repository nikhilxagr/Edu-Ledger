import { Router } from 'express';
import {
  listAdminReports,
  getAdminReport,
  generateReport,
  publishReport,
  unpublishReport,
  republishReport,
  downloadAdminPdf,
  downloadAdminCsv,
  getAdminReportHistory,
} from '../../controllers/report.controller.js';
import {
  requireAuthenticatedUser,
  requireSuperAdmin,
  csrfOriginProtection,
} from '../../middleware/auth.middleware.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  billingPeriodParamSchema,
  generateReportBodySchema,
  publishReportBodySchema,
} from '../../validators/report.validators.js';

const router = Router();

// All routes in this module require Super Admin privilege
router.use(requireAuthenticatedUser, requireSuperAdmin);

// 1. List all reports (with stale detection)
router.get('/', listAdminReports);

// 2. Generate a new draft report or refresh an un-generated cycle
router.post(
  '/generate',
  csrfOriginProtection,
  validateRequest({ body: generateReportBodySchema }),
  generateReport
);

// 3. Get single report details / live preview
router.get(
  '/:billingPeriod',
  validateRequest({ params: billingPeriodParamSchema }),
  getAdminReport
);

// 4. Publish report
router.post(
  '/:billingPeriod/publish',
  csrfOriginProtection,
  validateRequest({ params: billingPeriodParamSchema, body: publishReportBodySchema }),
  publishReport
);

// 5. Unpublish report
router.post(
  '/:billingPeriod/unpublish',
  csrfOriginProtection,
  validateRequest({ params: billingPeriodParamSchema }),
  unpublishReport
);

// 6. Republish report with refreshed data
router.post(
  '/:billingPeriod/republish',
  csrfOriginProtection,
  validateRequest({ params: billingPeriodParamSchema, body: publishReportBodySchema }),
  republishReport
);

// 7. Download PDF (Admin preview)
router.get(
  '/:billingPeriod/pdf',
  validateRequest({ params: billingPeriodParamSchema }),
  downloadAdminPdf
);

// 8. Download CSV (Admin preview)
router.get(
  '/:billingPeriod/csv',
  validateRequest({ params: billingPeriodParamSchema }),
  downloadAdminCsv
);

// 9. View Audit History
router.get(
  '/:billingPeriod/history',
  validateRequest({ params: billingPeriodParamSchema }),
  getAdminReportHistory
);

export const adminReportRoutes = router;
