import { CorsOptions } from 'cors';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

export const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (such as mobile apps, server-to-server curl, or same-origin)
    if (!origin) {
      return callback(null, true);
    }

    const normalizedOrigin = origin.replace(/\/$/, '');
    const normalizedClientOrigin = env.CLIENT_ORIGIN.replace(/\/$/, '');

    if (
      normalizedOrigin === normalizedClientOrigin ||
      env.NODE_ENV === 'test' ||
      /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(normalizedOrigin)
    ) {
      return callback(null, true);
    }

    logger.warn('CORS request rejected from unauthorized origin', { rejectedOrigin: origin });
    return callback(new Error(`Origin '${origin}' not allowed by CORS policy`), false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  exposedHeaders: ['X-Request-Id'],
  maxAge: 86400, // 24 hours pre-flight caching
};
