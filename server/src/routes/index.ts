import { Router } from 'express';
import { healthRoutes } from './health.routes.js';
import { authRoutes } from './auth.routes.js';
import { adminRoutes } from './admin/index.js';

const router = Router();

// Health & Readiness Endpoints (/api/health, /api/health/ready)
router.use('/health', healthRoutes);

// Authentication & Identity Endpoints (/api/auth/*)
router.use('/auth', authRoutes);

// Protected Super Admin Financial Management Endpoints (/api/admin/*)
router.use('/admin', adminRoutes);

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
        auth: '/api/auth',
        admin: {
          hostelFees: '/api/admin/hostel-fees',
          mess: '/api/admin/mess',
          outsideExpenses: '/api/admin/outside-expenses',
        },
      },
    },
  });
});

export const apiRoutes = router;
