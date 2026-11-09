import { Router, Request, Response, NextFunction } from 'express';
import {
  requireAuthenticatedUser,
  requireAdminOrAbove,
  requireSuperAdmin,
  csrfOriginProtection,
} from '../middleware/auth.middleware.js';
import { getSystemSettings, updateSystemSettings, getMonthScope } from '../services/systemSettings.service.js';
import { AuditLog } from '../models/AuditLog.js';

const router = Router();

router.get('/', requireAuthenticatedUser, requireAdminOrAbove, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const settings = await getSystemSettings();
    res.status(200).json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
});

router.get('/scope/:month', requireAuthenticatedUser, requireAdminOrAbove, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const scope = await getMonthScope(String(req.params.month));
    res.status(200).json({ success: true, data: scope });
  } catch (err) {
    next(err);
  }
});

router.patch('/', csrfOriginProtection, requireAuthenticatedUser, requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      financialStartDate,
      institutionName,
      hostelName,
      academicTerm,
      defaultHostelFeePaise,
      defaultMealRatesPaise,
      expectedRevision,
    } = req.body || {};

    const updated = await updateSystemSettings({
      financialStartDate,
      institutionName,
      hostelName,
      academicTerm,
      defaultHostelFeePaise,
      defaultMealRatesPaise,
      expectedRevision,
      actorEmail: req.user?.email,
    });

    await AuditLog.create({
      performedBy: req.user!._id,
      performerEmail: req.user!.email,
      action: 'SETTINGS_CHANGE',
      entityType: 'setting',
      entityId: 'system_settings',
      changesSummary: `Updated system settings (revision ${updated.revision}, financialStartDate: ${updated.financialStartDate ?? 'unset'}).`,
      details: {
        financialStartDate: updated.financialStartDate,
        defaultHostelFeePaise: updated.defaultHostelFeePaise,
        revision: updated.revision,
      },
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

export const systemSettingsRoutes = router;
