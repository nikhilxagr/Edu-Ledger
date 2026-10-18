import { z } from 'zod';
import {
  billingPeriodValidator,
  paiseValidator,
  positivePaiseValidator,
} from './financial.validators.js';

export const categoryBudgetsPaiseValidator = z.object({
  hostelAccommodationPaise: paiseValidator.optional(),
  hostelMessPaise: paiseValidator.optional(),
  restaurantsPaise: paiseValidator.optional(),
  streetFoodPaise: paiseValidator.optional(),
  onlineOrderPaise: paiseValidator.optional(),
  snacksPaise: paiseValidator.optional(),
  groceriesPaise: paiseValidator.optional(),
  beveragesPaise: paiseValidator.optional(),
  otherPaise: paiseValidator.optional(),
});

export const createBudgetSchema = z.object({
  billingPeriod: billingPeriodValidator,
  totalBudgetPaise: positivePaiseValidator,
  categoryBudgetsPaise: categoryBudgetsPaiseValidator.optional(),
  notes: z.string().max(500, 'Notes cannot exceed 500 characters').optional(),
});

export const updateBudgetSchema = z.object({
  totalBudgetPaise: positivePaiseValidator.optional(),
  categoryBudgetsPaise: categoryBudgetsPaiseValidator.optional(),
  notes: z.string().max(500, 'Notes cannot exceed 500 characters').optional().nullable(),
});

export const analyticsPeriodQuerySchema = z.object({
  period: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Period must be in YYYY-MM format')
    .optional(),
});

export const publishReportSchema = z.object({
  publish: z.boolean({ required_error: 'Publish status is required' }),
});
