import { Router } from 'express';
import * as userController from '../../controllers/user.controller.js';
import { csrfOriginProtection } from '../../middleware/auth.middleware.js';

const router = Router();

// GET /api/admin/users - List users with server-side pagination, search, and filtering
router.get('/', userController.listUsers);

// GET /api/admin/users/:userId - Get user details and recent audit history
router.get('/:userId', userController.getUserById);

// POST /api/admin/users/provision - Provision a new member/admin/public account
router.post('/provision', csrfOriginProtection, userController.provisionAccount);

// PATCH /api/admin/users/:userId/status - Suspend or reactivate an account
router.patch('/:userId/status', csrfOriginProtection, userController.updateUserStatus);

// POST /api/admin/users/:userId/reset-password - Reset password and revoke sessions
router.post('/:userId/reset-password', csrfOriginProtection, userController.resetUserPassword);

// POST /api/admin/users/:userId/revoke-sessions - Invalidate all active sessions for a user
router.post('/:userId/revoke-sessions', csrfOriginProtection, userController.revokeUserSessions);

export const adminUserRoutes = router;
