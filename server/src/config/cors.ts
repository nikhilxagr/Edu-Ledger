import { CorsOptions } from 'cors';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

export function getAllowedOrigins(): string[] {
  return env.CLIENT_ORIGIN.split(',')
    .map((u) => u.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true;
  const normalizedOrigin = origin.replace(/\/$/, '');

  if (env.NODE_ENV === 'test') return true;

  if (getAllowedOrigins().includes(normalizedOrigin)) {
    return true;
  }

  if (
    env.NODE_ENV !== 'production' &&
    /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(normalizedOrigin)
  ) {
    return true;
  }

  if (
    env.ALLOW_VERCEL_PREVIEWS === 'true' &&
    /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalizedOrigin)
  ) {
    return true;
  }

  return false;
}

export const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }

    logger.warn('CORS request rejected from unauthorized origin', { rejectedOrigin: origin });
    return callback(new Error(`Origin '${origin}' not allowed by CORS policy`), false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'X-Idempotency-Key'],
  exposedHeaders: ['X-Request-Id'],
  maxAge: 86400, // 24 hours pre-flight caching
};
