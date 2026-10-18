import { Router } from 'express';
import {
  listHostelFees,
  getHostelFee,
  createHostelFee,
  updateHostelFee,
  deleteHostelFee,
} from '../../controllers/hostelFee.controller.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { csrfOriginProtection } from '../../middleware/auth.middleware.js';
import {
  createHostelFeeSchema,
  updateHostelFeeSchema,
} from '../../validators/financial.validators.js';

const router = Router();

router.get('/', listHostelFees);
router.get('/:id', getHostelFee);

router.post(
  '/',
  csrfOriginProtection,
  validateRequest({ body: createHostelFeeSchema }),
  createHostelFee
);

router.patch(
  '/:id',
  csrfOriginProtection,
  validateRequest({ body: updateHostelFeeSchema }),
  updateHostelFee
);

router.delete('/:id', csrfOriginProtection, deleteHostelFee);

export const adminHostelFeeRoutes = router;
