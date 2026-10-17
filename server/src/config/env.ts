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
  CLIENT_ORIGIN: z.string().url('CLIENT_ORIGIN must be a valid URL').default('http://localhost:5173'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  DEFAULT_HOSTEL_FEE_PAISE: z
    .string()
    .default('260000')
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().int().nonnegative()),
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
    return envSchema.parse({});
  }
})();
