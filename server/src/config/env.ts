import dotenv from 'dotenv';
import { z } from 'zod';
import { logger } from '../utils/logger.js';

dotenv.config();

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z
    .string()
    .default('5000')
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().int().positive().max(65535)),
  MONGODB_URI: z
    .string()
    .min(1, 'MONGODB_URI is required')
    .refine(
      (uri) => uri.startsWith('mongodb://') || uri.startsWith('mongodb+srv://'),
      'MONGODB_URI must be a valid MongoDB connection string starting with mongodb:// or mongodb+srv://'
    )
    .default('mongodb://127.0.0.1:27017/student_spend_tracker'),
  CLIENT_ORIGIN: z
    .string()
    .default('http://localhost:5173')
    .refine(
      (val) =>
        val
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .every((u) => {
            try {
              const parsed = new URL(u);
              return parsed.protocol === 'http:' || parsed.protocol === 'https:';
            } catch {
              return false;
            }
          }),
      'CLIENT_ORIGIN must be a valid URL'
    ),
  ALLOW_VERCEL_PREVIEWS: z.enum(['true', 'false']).optional().default('true'),
  ALLOW_PUBLIC_SIGNUP: z.enum(['true', 'false']).optional().default('false'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  DEFAULT_HOSTEL_FEE_PAISE: z
    .string()
    .default('260000')
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().int().nonnegative()),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must be at least 32 characters long for security')
    .default('student-spend-tracker-dev-jwt-secret-key-must-be-32-chars-minimum!'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECRET: z
    .string()
    .min(16, 'COOKIE_SECRET must be at least 16 characters long')
    .default('cookie-secret-signing-key-dev-16-chars!'),
  COOKIE_NAME: z.string().default('sst_auth_token'),
  SUPER_ADMIN_EMAIL: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : typeof val === 'string' ? val.trim() : val),
    z.string().email('SUPER_ADMIN_EMAIL must be a valid email').optional()
  ),
  SUPER_ADMIN_PASSWORD: z.preprocess(
    (val) => (typeof val === 'string' && val === '' ? undefined : val),
    z.string().min(8, 'SUPER_ADMIN_PASSWORD must be at least 8 characters').optional()
  ),
  SUPER_ADMIN_NAME: z.string().min(2).default('Primary Super Admin'),
  APP_TIMEZONE: z.string().default('Asia/Kolkata'),
  MEAL_MAX_PHYSICAL_PLATES: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : undefined)),
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().optional(),
});

export type EnvConfig = z.infer<typeof envSchema>;

export const validateEnv = (inputEnv: Record<string, string | undefined>): EnvConfig => {
  const result = envSchema.safeParse(inputEnv);
  if (!result.success) {
    const formatted = result.error.format();
    logger.error('Invalid environment configuration', { errors: formatted });
    throw new Error(`Environment validation failed: ${JSON.stringify(formatted)}`);
  }
  return result.data;
};

export const env: EnvConfig = (() => {
  try {
    const validated = validateEnv(process.env);
    logger.setLevel(validated.LOG_LEVEL);
    return validated;
  } catch (error) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('Fatal environment configuration error:', error);
      process.exit(1);
    }
    // Safe fallback for isolated unit testing
    return envSchema.parse({ NODE_ENV: process.env.NODE_ENV || 'test' });
  }
})();
