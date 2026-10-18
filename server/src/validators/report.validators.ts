import { z } from 'zod';
import { isValidBillingPeriod } from '../utils/money.js';

export const billingPeriodParamSchema = z.object({
  billingPeriod: z
    .string()
    .trim()
    .refine(isValidBillingPeriod, {
      message: 'Billing period must be formatted as YYYY-MM (e.g., 2026-10)',
    }),
});

export const reportPeriodQuerySchema = z.object({
  billingPeriod: z
    .string()
    .trim()
    .refine(isValidBillingPeriod, {
      message: 'Billing period must be formatted as YYYY-MM (e.g., 2026-10)',
    })
    .optional(),
});

export const generateReportBodySchema = z.object({
  billingPeriod: z
    .string()
    .trim()
    .refine(isValidBillingPeriod, {
      message: 'Billing period must be formatted as YYYY-MM (e.g., 2026-10)',
    }),
  notes: z.string().trim().max(1000).optional(),
});

export const publishReportBodySchema = z.object({
  notes: z.string().trim().max(1000).optional(),
});
