import { z } from 'zod';

export const listUsersQuerySchema = z.object({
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
    .default('10')
    .transform((val) => parseInt(val, 10))
    .refine((val) => !isNaN(val) && val >= 1 && val <= 100, {
      message: 'Limit must be an integer between 1 and 100',
    }),
  search: z.string().trim().max(100).optional(),
  status: z.enum(['all', 'active', 'suspended']).optional().default('all'),
  role: z.enum(['all', 'super_admin', 'admin', 'member', 'public_user']).optional().default('all'),
  sortBy: z
    .enum(['createdAt', 'displayName', 'email', 'lastLoginAt', 'status', 'role'])
    .optional()
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
});

export const userIdParamSchema = z.object({
  userId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format. Must be a 24-character hexadecimal ObjectId'),
});

export const updateUserStatusSchema = z.object({
  status: z.enum(['active', 'suspended'], {
    errorMap: () => ({ message: "Status must be either 'active' or 'suspended'" }),
  }),
  reason: z.string().trim().max(500, 'Reason cannot exceed 500 characters').optional(),
});

export const provisionUserSchema = z.object({
  displayName: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  password: z.string().min(8).max(256),
  role: z.enum(['admin', 'member', 'public_user']),
  memberId: z.string().trim().optional().nullable(),
});

export const resetUserPasswordSchema = z.object({
  newPassword: z.string().min(8).max(256),
  reason: z.string().trim().max(300).optional(),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
export type ProvisionUserInput = z.infer<typeof provisionUserSchema>;
export type ResetUserPasswordInput = z.infer<typeof resetUserPasswordSchema>;
