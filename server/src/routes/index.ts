import { Router } from 'express';
import { healthRoutes } from './health.routes.js';
import { authRoutes } from './auth.routes.js';

const router = Router();

// Health & Readiness Endpoints (/api/health, /api/health/ready)
router.use('/health', healthRoutes);

// Authentication & Identity Endpoints (/api/auth/*)
router.use('/auth', authRoutes);

// Root API v1 Gateway Metadata
router.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      message: 'Student Spend Tracker Backend API v1',
      version: '1.0.0',
      status: 'operational',
      endpoints: {
        health: '/api/health',
        readiness: '/api/health/ready',
        auth: {
          signup: 'POST /api/auth/signup',
          login: 'POST /api/auth/login',
          adminLogin: 'POST /api/auth/admin/login',
          logout: 'POST /api/auth/logout',
          me: 'GET /api/auth/me',
        },
      },
    },
  });
});

export const apiRoutes = router;
