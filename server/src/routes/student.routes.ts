import { Router, Request, Response, NextFunction } from 'express';
import {
  requireAuthenticatedUser,
  requireAdminOrAbove,
  requireSuperAdmin,
  csrfOriginProtection,
} from '../middleware/auth.middleware.js';
import { studentService } from '../services/student.service.js';
import { studentResolver } from '../services/studentResolver.service.js';
import { StudentAuditEvent } from '../models/StudentAuditEvent.js';
import { assertSafeStudentId } from '../utils/studentId.js';
import { AppError } from '../utils/errors.js';

const router = Router();

// Public/Member authenticated roster read (safe labels only, no emails/phones)
router.get('/roster', requireAuthenticatedUser, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const students = await studentResolver.listAll();
    res.status(200).json({
      success: true,
      data: students.map((s) => ({
        studentId: s.studentId,
        displayName: s.displayName,
        status: s.status,
        rosterOrder: s.rosterOrder,
        mealEligibilityFrom: s.mealEligibilityFrom,
        mealEligibilityUntil: s.mealEligibilityUntil,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// Eligible students for a specific YYYY-MM-DD date
router.get('/eligible/:date', requireAuthenticatedUser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const students = await studentResolver.listEligibleOn(String(req.params.date));
    res.status(200).json({
      success: true,
      data: students.map((s) => ({
        studentId: s.studentId,
        displayName: s.displayName,
        status: s.status,
        rosterOrder: s.rosterOrder,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// Admin & Super Admin full list
router.get('/', requireAuthenticatedUser, requireAdminOrAbove, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const students = await studentResolver.listAll();
    res.status(200).json({ success: true, data: students });
  } catch (err) {
    next(err);
  }
});

// Admin & Super Admin detail + audit events
router.get('/:studentId', requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const studentId = assertSafeStudentId(String(req.params.studentId));
    const student = await studentResolver.assertKnown(studentId);
    const auditEvents = await StudentAuditEvent.find({ studentId })
      .sort({ createdAt: -1 })
      .limit(25)
      .lean();
    res.status(200).json({ success: true, data: { student, auditEvents } });
  } catch (err) {
    next(err);
  }
});

// Super Admin: Create new student in dynamic registry
router.post('/', csrfOriginProtection, requireAuthenticatedUser, requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { studentId, displayName, email, phone, mealEligibilityFrom, mealEligibilityUntil, reason } = req.body || {};
    const created = await studentService.createStudent({
      studentId,
      displayName,
      email,
      phone,
      mealEligibilityFrom,
      mealEligibilityUntil,
      reason: reason || 'Added student to roster',
      actor: req.user!,
    });
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

// Super Admin: Update student profile or eligibility bounds
router.patch('/:studentId', csrfOriginProtection, requireAuthenticatedUser, requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const studentId = assertSafeStudentId(String(req.params.studentId));
    const { displayName, email, phone, mealEligibilityFrom, mealEligibilityUntil, rosterOrder, reason, expectedUpdatedAt } = req.body || {};
    const updated = await studentService.updateStudent({
      studentId,
      updates: { displayName, email, phone, mealEligibilityFrom, mealEligibilityUntil, rosterOrder },
      reason: reason || 'Updated student profile',
      expectedUpdatedAt,
      actor: req.user!,
    });
    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

// Super Admin: Archive student (preserves all history; optionally suspends linked login)
router.post('/:studentId/archive', csrfOriginProtection, requireAuthenticatedUser, requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const studentId = assertSafeStudentId(String(req.params.studentId));
    const { reason, disableAccount, expectedUpdatedAt } = req.body || {};
    if (!reason || typeof reason !== 'string' || !reason.trim()) {
      throw new AppError('A reason is required to archive a student.', 400, 'VALIDATION_ERROR');
    }
    const archived = await studentService.archiveStudent({
      studentId,
      reason,
      disableAccount: Boolean(disableAccount),
      expectedUpdatedAt,
      actor: req.user!,
    });
    res.status(200).json({ success: true, data: archived });
  } catch (err) {
    next(err);
  }
});

// Super Admin: Reactivate archived student
router.post('/:studentId/reactivate', csrfOriginProtection, requireAuthenticatedUser, requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const studentId = assertSafeStudentId(String(req.params.studentId));
    const { reason, expectedUpdatedAt } = req.body || {};
    if (!reason || typeof reason !== 'string' || !reason.trim()) {
      throw new AppError('A reason is required to reactivate a student.', 400, 'VALIDATION_ERROR');
    }
    const reactivated = await studentService.reactivateStudent({
      studentId,
      reason,
      expectedUpdatedAt,
      actor: req.user!,
    });
    res.status(200).json({ success: true, data: reactivated });
  } catch (err) {
    next(err);
  }
});

export const studentRoutes = router;
