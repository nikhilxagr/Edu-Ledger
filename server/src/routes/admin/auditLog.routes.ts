import { Router } from 'express';
import * as auditLogController from '../../controllers/auditLog.controller.js';

const router = Router();

// GET /api/admin/audit-logs - List audit logs with pagination, search, date range, action, and entity filters
router.get('/', auditLogController.listAuditLogs);

// GET /api/admin/audit-logs/stats - Overall summary counts by action and entity type
router.get('/stats', auditLogController.getAuditStats);

// GET /api/admin/audit-logs/:logId - Inspect full payload of single audit log
router.get('/:logId', auditLogController.getAuditLogById);

export const adminAuditLogRoutes = router;
