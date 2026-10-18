import { Router } from 'express';
import { getPublicDashboard } from '../controllers/public.controller.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { analyticsPeriodQuerySchema } from '../validators/budget.validators.js';

const router = Router();

// Public Dashboard endpoint: accessible without authentication, returns sanitized published aggregate data
router.get(
  '/dashboard',
  validateRequest({ query: analyticsPeriodQuerySchema }),
  getPublicDashboard
);

export const publicRoutes = router;
