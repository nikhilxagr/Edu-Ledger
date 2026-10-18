import { Router } from 'express';
import {
  listBudgets,
  getBudget,
  createBudget,
  updateBudget,
  deleteBudget,
} from '../../controllers/budget.controller.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { csrfOriginProtection } from '../../middleware/auth.middleware.js';
import {
  createBudgetSchema,
  updateBudgetSchema,
} from '../../validators/budget.validators.js';

const router = Router();

router.get('/', listBudgets);
router.get('/:period', getBudget);

router.post(
  '/',
  csrfOriginProtection,
  validateRequest({ body: createBudgetSchema }),
  createBudget
);

router.put(
  '/:period',
  csrfOriginProtection,
  validateRequest({ body: updateBudgetSchema }),
  updateBudget
);

router.patch(
  '/:period',
  csrfOriginProtection,
  validateRequest({ body: updateBudgetSchema }),
  updateBudget
);

router.delete('/:period', csrfOriginProtection, deleteBudget);

export const adminBudgetRoutes = router;
