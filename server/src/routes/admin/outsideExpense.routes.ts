import { Router } from 'express';
import {
  listExpenses,
  getExpense,
  createExpense,
  updateExpense,
  deleteExpense,
} from '../../controllers/outsideExpense.controller.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { csrfOriginProtection } from '../../middleware/auth.middleware.js';
import {
  createOutsideExpenseSchema,
  updateOutsideExpenseSchema,
} from '../../validators/financial.validators.js';

const router = Router();

router.get('/', listExpenses);
router.get('/:id', getExpense);

router.post(
  '/',
  csrfOriginProtection,
  validateRequest({ body: createOutsideExpenseSchema }),
  createExpense
);

router.patch(
  '/:id',
  csrfOriginProtection,
  validateRequest({ body: updateOutsideExpenseSchema }),
  updateExpense
);

router.delete('/:id', csrfOriginProtection, deleteExpense);

export const adminOutsideExpenseRoutes = router;
