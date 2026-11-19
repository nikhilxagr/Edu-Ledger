import { Router, Request, Response, NextFunction } from 'express';
import {
  requireAuthenticatedUser,
  requireSuperAdmin,
  csrfOriginProtection,
} from '../middleware/auth.middleware.js';
import { ReminderSettings, PushSubscription } from '../models/ReminderPush.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export const reminderSettingsRoutes = Router();

reminderSettingsRoutes.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    let settings = await ReminderSettings.findOne({ key: 'singleton' }).lean();
    if (!settings) {
      await ReminderSettings.create({ key: 'singleton' });
      settings = await ReminderSettings.findOne({ key: 'singleton' }).lean();
    }
    res.status(200).json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
});

reminderSettingsRoutes.put('/', csrfOriginProtection, requireAuthenticatedUser, requireSuperAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    let settings = await ReminderSettings.findOne({ key: 'singleton' });
    if (!settings) settings = new ReminderSettings({ key: 'singleton' });
    if (req.body?.reminders) {
      settings.reminders = {
        ...settings.reminders,
        ...req.body.reminders,
      };
    }
    settings.revision += 1;
    await settings.save();
    res.status(200).json({ success: true, data: settings.toObject() });
  } catch (err) {
    next(err);
  }
});

export const pushRoutes = Router();

pushRoutes.get('/public-key', (_req: Request, res: Response) => {
  const enabled = Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT);
  res.status(200).json({
    success: true,
    data: {
      enabled,
      publicKey: enabled ? env.VAPID_PUBLIC_KEY : null,
    },
  });
});

pushRoutes.post('/subscriptions/status', requireAuthenticatedUser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const memberId = req.user!.memberId;
    if (!memberId) {
      res.status(200).json({ success: true, data: { registered: false, preferences: null } });
      return;
    }
    const endpoint = String(req.body?.endpoint || '');
    const sub = endpoint ? await PushSubscription.findOne({ endpoint }).lean() : null;
    res.status(200).json({
      success: true,
      data: {
        registered: Boolean(sub && sub.memberId === memberId),
        belongsToAnotherAccount: Boolean(sub && sub.memberId !== memberId),
        preferences: sub?.preferences ?? null,
      },
    });
  } catch (err) {
    next(err);
  }
});

pushRoutes.post('/subscriptions', csrfOriginProtection, requireAuthenticatedUser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const memberId = req.user!.memberId;
    if (!memberId) {
      throw new AppError('Only student member accounts can register push devices.', 403, 'FORBIDDEN');
    }
    const { subscription, preferences } = req.body || {};
    if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
      throw new AppError('Valid Web Push subscription object is required.', 400, 'VALIDATION_ERROR');
    }
    const saved = await PushSubscription.findOneAndUpdate(
      { endpoint: subscription.endpoint },
      {
        memberId,
        endpoint: subscription.endpoint,
        keys: subscription.keys,
        ...(preferences ? { preferences } : {}),
        userAgent: req.get('user-agent') || null,
      },
      { upsert: true, new: true }
    ).lean();
    res.status(201).json({ success: true, data: saved });
  } catch (err) {
    next(err);
  }
});

pushRoutes.delete('/subscriptions', csrfOriginProtection, requireAuthenticatedUser, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const memberId = req.user!.memberId;
    const endpoint = String(req.body?.endpoint || '');
    if (memberId && endpoint) {
      await PushSubscription.deleteOne({ memberId, endpoint });
    }
    res.status(200).json({ success: true, data: { unsubscribed: true } });
  } catch (err) {
    next(err);
  }
});
