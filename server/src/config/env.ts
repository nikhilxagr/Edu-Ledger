import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().default('5000').transform((v) => parseInt(v, 10)),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/student_spend_tracker'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters long').default('development_jwt_secret_must_change_in_production'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECRET: z.string().min(16, 'COOKIE_SECRET must be at least 16 characters long').default('development_cookie_secret_must_change_in_prod'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  SUPER_ADMIN_EMAIL: z.string().email().default('admin@studenttracker.local'),
  SUPER_ADMIN_PASSWORD: z.string().min(8).default('ChangeThisPassword123!'),
  SUPER_ADMIN_NAME: z.string().default('System Super Admin'),
  DEFAULT_HOSTEL_FEE: z.string().default('2600').transform((v) => parseFloat(v)),
  DEFAULT_CURRENCY: z.string().default('INR'),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('❌ Invalid server environment configuration:', parsedEnv.error.format());
  process.exit(1);
}

export const env = parsedEnv.data;
