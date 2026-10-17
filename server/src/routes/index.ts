import { Router } from 'express';
import { healthRoutes } from './health.routes.js';

const router = Router();

// Health & Readiness Endpoints (/api/health, /api/health/ready)
router.use('/health', healthRoutes);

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
      },
    },
  });
});

export const apiRoutes = router;
