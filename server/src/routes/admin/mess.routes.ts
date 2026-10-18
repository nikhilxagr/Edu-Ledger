import { Router } from 'express';
import {
  listMessPeriods,
  getMessPeriod,
  createOrUpdateMessPeriod,
  listMealRecords,
  createMealRecord,
  updateMealRecord,
  deleteMealRecord,
} from '../../controllers/mess.controller.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { csrfOriginProtection } from '../../middleware/auth.middleware.js';
import {
  messPeriodSchema,
  updateMessPeriodSchema,
  createMealRecordSchema,
  updateMealRecordSchema,
} from '../../validators/financial.validators.js';

const router = Router();

// Mess Billing Period Routes
router.get('/periods', listMessPeriods);
router.get('/periods/:period', getMessPeriod);

router.post(
  '/periods',
  csrfOriginProtection,
  validateRequest({ body: messPeriodSchema }),
  createOrUpdateMessPeriod
);

router.patch(
  '/periods/:period',
  csrfOriginProtection,
  validateRequest({ body: updateMessPeriodSchema }),
  createOrUpdateMessPeriod
);

// Meal Record Routes
router.get('/meals', listMealRecords);

router.post(
  '/meals',
  csrfOriginProtection,
  validateRequest({ body: createMealRecordSchema }),
  createMealRecord
);

router.patch(
  '/meals/:id',
  csrfOriginProtection,
  validateRequest({ body: updateMealRecordSchema }),
  updateMealRecord
);

router.delete('/meals/:id', csrfOriginProtection, deleteMealRecord);

export const adminMessRoutes = router;
