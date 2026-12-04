import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { corsOptions } from './config/cors.js';
import { globalRateLimiter } from './config/rateLimit.js';
import { requestId } from './middleware/requestId.js';
import { requestLogger } from './middleware/requestLogger.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { csrfOriginProtection } from './middleware/auth.middleware.js';
import { apiRoutes } from './routes/index.js';
import { healthRoutes } from './routes/health.routes.js';

export const app = express();

// Trust first reverse-proxy hop (Render / Vercel / Nginx TLS ingress)
app.set('trust proxy', 1);

// 1. Security Headers via Helmet
app.use(helmet());

// 2. Strict CORS Configuration
app.use(cors(corsOptions));

// 3. Request Tracing ID
app.use(requestId);

// 4. Structured HTTP Request Logging
app.use(requestLogger);

// 5. Global Rate Limiter
app.use(globalRateLimiter);

// 5b. Global Same-Origin CSRF Enforcement for Mutating Requests
app.use('/api', csrfOriginProtection);
app.use('/api/v1', csrfOriginProtection);

// 6. Request Body Parsing with strict size limits
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(cookieParser(env.COOKIE_SECRET));

// 7. Route Mounting
// Root /health alias for container / ingress health checks
app.use('/health', healthRoutes);

// Consistent API Mount points
app.use('/api', apiRoutes);
app.use('/api/v1', apiRoutes);

// 8. 404 Route Catch-All
app.use(notFound);

// 9. Centralized Error Handler (must be last middleware)
app.use(errorHandler);
