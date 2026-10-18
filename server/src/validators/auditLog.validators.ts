import { z } from 'zod';

export const listAuditLogsQuerySchema = z
  .object({
    page: z
      .string()
      .optional()
      .default('1')
      .transform((val) => parseInt(val, 10))
      .refine((val) => !isNaN(val) && val >= 1, {
        message: 'Page must be an integer greater than or equal to 1',
      }),
    limit: z
      .string()
      .optional()
      .default('20')
      .transform((val) => parseInt(val, 10))
      .refine((val) => !isNaN(val) && val >= 1 && val <= 100, {
        message: 'Limit must be an integer between 1 and 100',
      }),
    search: z.string().trim().max(100).optional(),
    action: z
      .enum([
        'all',
        'CREATE',
        'UPDATE',
        'DELETE',
        'PUBLISH',
        'UNPUBLISH',
        'LOGIN',
        'SETTINGS_CHANGE',
      ])
      .optional()
      .default('all'),
    entityType: z
      .enum([
        'all',
        'hostel_fee',
        'mess_log',
        'outside_expense',
        'budget',
        'billing_period',
        'published_report',
        'user',
        'setting',
        'system',
      ])
      .optional()
      .default('all'),
    startDate: z.string().datetime({ offset: true }).optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
    endDate: z.string().datetime({ offset: true }).optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
    sortBy: z.enum(['timestamp']).optional().default('timestamp'),
    sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return new Date(data.startDate).getTime() <= new Date(data.endDate).getTime();
      }
      return true;
    },
    {
      message: 'startDate must be less than or equal to endDate',
      path: ['startDate'],
    }
  );

export const auditLogIdParamSchema = z.object({
  logId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid audit log ID format. Must be a 24-character hexadecimal ObjectId'),
});

export type ListAuditLogsQuery = z.infer<typeof listAuditLogsQuerySchema>;
