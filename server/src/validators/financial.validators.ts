import { z } from 'zod';
import {
  OUTSIDE_CATEGORIES,
  PAYMENT_METHODS,
  MEAL_TYPES,
  isValidBillingPeriod,
  isValidDateString,
  isValidPaise,
} from '../utils/money.js';

// Custom Zod validators for domain types
export const billingPeriodValidator = z
  .string({ required_error: 'Billing period is required' })
  .refine(isValidBillingPeriod, {
    message: 'Billing period must be formatted as YYYY-MM with a valid calendar month',
  });

export const dateValidator = z
  .string({ required_error: 'Date is required' })
  .refine(isValidDateString, {
    message: 'Date must be formatted as YYYY-MM-DD with a valid calendar date',
  });

export const paiseValidator = z
  .number({ required_error: 'Amount in paise is required' })
  .int('Amount in paise must be an integer')
  .nonnegative('Amount in paise cannot be negative')
  .refine(isValidPaise, { message: 'Invalid safe integer paise amount' });

export const positivePaiseValidator = z
  .number({ required_error: 'Amount in paise is required' })
  .int('Amount in paise must be an integer')
  .positive('Amount in paise must be greater than zero')
  .refine(isValidPaise, { message: 'Invalid safe integer paise amount' });

// Hostel Fee Schemas
export const createHostelFeeSchema = z.object({
  billingPeriod: billingPeriodValidator,
  amountPaise: paiseValidator.optional().default(260000), // Default ₹2,600
  status: z.enum(['pending', 'paid', 'waived']).optional().default('pending'),
  effectiveDate: z.string().optional(),
  paidDate: z.string().optional(),
  receiptReference: z.string().max(100).optional(),
  remarks: z.string().max(500).optional(),
});

export const updateHostelFeeSchema = z.object({
  amountPaise: paiseValidator.optional(),
  status: z.enum(['pending', 'paid', 'waived']).optional(),
  effectiveDate: z.string().optional(),
  paidDate: z.string().optional().nullable(),
  receiptReference: z.string().max(100).optional().nullable(),
  remarks: z.string().max(500).optional().nullable(),
});

// Mess Billing Period Schemas
export const messPeriodSchema = z.object({
  billingPeriod: billingPeriodValidator,
  billingMode: z.enum(['fixed', 'per_meal'], {
    required_error: 'Billing mode must be either fixed or per_meal',
  }),
  fixedFeePaise: paiseValidator.optional(),
  fixedPaymentStatus: z.enum(['pending', 'paid', 'waived']).optional().default('pending'),
  status: z.enum(['active', 'closed']).optional().default('active'),
  ratesPaise: z
    .object({
      breakfast: paiseValidator.optional(),
      lunch: paiseValidator.optional(),
      snacks: paiseValidator.optional(),
      dinner: paiseValidator.optional(),
    })
    .optional(),
  remarks: z.string().max(500).optional(),
});

export const updateMessPeriodSchema = z.object({
  billingMode: z.enum(['fixed', 'per_meal']).optional(),
  fixedFeePaise: paiseValidator.optional(),
  fixedPaymentStatus: z.enum(['pending', 'paid', 'waived']).optional(),
  status: z.enum(['active', 'closed']).optional(),
  ratesPaise: z
    .object({
      breakfast: paiseValidator.optional(),
      lunch: paiseValidator.optional(),
      snacks: paiseValidator.optional(),
      dinner: paiseValidator.optional(),
    })
    .optional(),
  remarks: z.string().max(500).optional().nullable(),
});

// Meal Record Schemas
export const createMealRecordSchema = z.object({
  billingPeriod: billingPeriodValidator,
  date: dateValidator,
  mealType: z.enum(MEAL_TYPES, {
    required_error: 'Meal type must be breakfast, lunch, snacks, or dinner',
  }),
  ratePaise: paiseValidator.optional(),
  attended: z.boolean().optional().default(true),
  notes: z.string().max(200).optional(),
});

export const updateMealRecordSchema = z.object({
  ratePaise: paiseValidator.optional(),
  attended: z.boolean().optional(),
  notes: z.string().max(200).optional().nullable(),
});

// Outside Expense Schemas
export const createOutsideExpenseSchema = z.object({
  title: z
    .string({ required_error: 'Title is required' })
    .trim()
    .min(2, 'Title must be at least 2 characters')
    .max(150, 'Title cannot exceed 150 characters'),
  amountPaise: positivePaiseValidator,
  category: z.enum(OUTSIDE_CATEGORIES, {
    required_error: 'Category is required',
  }),
  date: dateValidator,
  billingPeriod: billingPeriodValidator.optional(),
  paymentMethod: z.enum(PAYMENT_METHODS, {
    required_error: 'Payment method is required',
  }),
  notes: z.string().max(500).optional(),
  receiptReference: z.string().max(200).optional(),
});

export const updateOutsideExpenseSchema = z.object({
  title: z.string().trim().min(2).max(150).optional(),
  amountPaise: positivePaiseValidator.optional(),
  category: z.enum(OUTSIDE_CATEGORIES).optional(),
  date: dateValidator.optional(),
  billingPeriod: billingPeriodValidator.optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  notes: z.string().max(500).optional().nullable(),
  receiptReference: z.string().max(200).optional().nullable(),
});
