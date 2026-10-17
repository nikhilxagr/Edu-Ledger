import { Router } from 'express';
import { getLiveness, getReadiness } from '../controllers/health.controller.js';

const router = Router();

// GET /api/health (or /health) - Process liveness probe
router.get('/', getLiveness);

// GET /api/health/ready - Database & dependency readiness probe
router.get('/ready', getReadiness);

export const healthRoutes = router;
