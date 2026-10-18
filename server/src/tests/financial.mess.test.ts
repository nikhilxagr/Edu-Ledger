import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app.js';
import { MessBillingPeriod } from '../models/MessBillingPeriod.js';
import { MealRecord } from '../models/MealRecord.js';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { generateAuthToken } from '../services/auth.service.js';
import { env } from '../config/env.js';

describe('Module B: Hostel Mess Management & Anti-Duplication Rules', () => {
  const superAdminId = new mongoose.Types.ObjectId();
  const studentId = new mongoose.Types.ObjectId();

  const superAdminToken = generateAuthToken({
    userId: superAdminId.toString(),
    email: 'admin@studenttracker.local',
    role: 'super_admin',
  });

  const studentToken = generateAuthToken({
    userId: studentId.toString(),
    email: 'student@college.edu',
    role: 'public_user',
  });

  beforeEach(() => {
    vi.restoreAllMocks();

    vi.spyOn(User, 'findById').mockImplementation(async (id: any) => {
      if (id.toString() === superAdminId.toString()) {
        return {
          _id: superAdminId,
          email: 'admin@studenttracker.local',
          role: 'super_admin',
          status: 'active',
        } as any;
      }
      if (id.toString() === studentId.toString()) {
        return {
          _id: studentId,
          email: 'student@college.edu',
          role: 'public_user',
          status: 'active',
        } as any;
      }
      return null;
    });
  });

  describe('1. Access Control & Authorization (RBAC)', () => {
    it('rejects unauthenticated visitor with 401 Unauthorized', async () => {
      const res = await request(app).get('/api/admin/mess/periods');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects registered student from updating mess billing period with 403 Forbidden', async () => {
      const res = await request(app)
        .post('/api/admin/mess/periods')
        .set('Cookie', [`${env.COOKIE_NAME}=${studentToken}`])
        .send({
          billingPeriod: '2026-10',
          billingMode: 'fixed',
          fixedFeePaise: 300000,
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects registered student from logging meals with 403 Forbidden', async () => {
      const res = await request(app)
        .post('/api/admin/mess/meals')
        .set('Cookie', [`${env.COOKIE_NAME}=${studentToken}`])
        .send({
          billingPeriod: '2026-10',
          date: '2026-10-18',
          mealType: 'lunch',
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('2. Mode A: Per-Meal Billing Lifecycle', () => {
    it('configures per-meal billing period and logs audit trail', async () => {
      vi.spyOn(MessBillingPeriod, 'findOne').mockResolvedValue(null as any);
      vi.spyOn(MealRecord, 'find').mockResolvedValue([] as any);
      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const mockSave = vi.fn().mockResolvedValue(true);
      vi.spyOn(MessBillingPeriod.prototype, 'save').mockImplementation(mockSave);

      const res = await request(app)
        .post('/api/admin/mess/periods')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({
          billingPeriod: '2026-10',
          billingMode: 'per_meal',
          ratesPaise: {
            breakfast: 3000,
            lunch: 5000,
            snacks: 2000,
            dinner: 5000,
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.period.billingMode).toBe('per_meal');
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CREATE',
          entityType: 'billing_period',
        })
      );
    });

    it('creates chargeable meal record when attended in per-meal mode', async () => {
      vi.spyOn(MealRecord, 'findOne').mockResolvedValue(null as any);
      vi.spyOn(MessBillingPeriod, 'findOne').mockResolvedValue({
        billingPeriod: '2026-10',
        billingMode: 'per_meal',
        ratesPaise: { lunch: 5000 },
        save: vi.fn(),
      } as any);

      const fakeMealId = new mongoose.Types.ObjectId();
      const mockCreated = {
        _id: fakeMealId,
        billingPeriod: '2026-10',
        date: '2026-10-18',
        mealType: 'lunch',
        ratePaise: 5000,
        attended: true,
        costPaise: 5000,
        isChargeable: true,
      };

      vi.spyOn(MealRecord, 'create').mockResolvedValue(mockCreated as any);
      vi.spyOn(MealRecord, 'find').mockResolvedValue([mockCreated] as any);
      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .post('/api/admin/mess/meals')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({
          billingPeriod: '2026-10',
          date: '2026-10-18',
          mealType: 'lunch',
          attended: true,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.record.costPaise).toBe(5000);
      expect(res.body.data.record.isChargeable).toBe(true);
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CREATE',
          entityType: 'mess_log',
        })
      );
    });

    it('records skipped meal with ₹0 cost and preserves attendance record', async () => {
      vi.spyOn(MealRecord, 'findOne').mockResolvedValue(null as any);
      vi.spyOn(MessBillingPeriod, 'findOne').mockResolvedValue({
        billingPeriod: '2026-10',
        billingMode: 'per_meal',
        ratesPaise: { dinner: 5000 },
        save: vi.fn(),
      } as any);

      const fakeMealId = new mongoose.Types.ObjectId();
      const mockCreated = {
        _id: fakeMealId,
        billingPeriod: '2026-10',
        date: '2026-10-18',
        mealType: 'dinner',
        ratePaise: 5000,
        attended: false,
        costPaise: 0,
        isChargeable: true,
      };

      vi.spyOn(MealRecord, 'create').mockResolvedValue(mockCreated as any);
      vi.spyOn(MealRecord, 'find').mockResolvedValue([mockCreated] as any);
      vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .post('/api/admin/mess/meals')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({
          billingPeriod: '2026-10',
          date: '2026-10-18',
          mealType: 'dinner',
          attended: false,
          notes: 'Absent on weekend trip',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.record.attended).toBe(false);
      expect(res.body.data.record.costPaise).toBe(0);
    });

    it('prevents duplicate meal record on same date and meal type (409 Conflict)', async () => {
      vi.spyOn(MealRecord, 'findOne').mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
        billingPeriod: '2026-10',
        date: '2026-10-18',
        mealType: 'breakfast',
      } as any);

      const res = await request(app)
        .post('/api/admin/mess/meals')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({
          billingPeriod: '2026-10',
          date: '2026-10-18',
          mealType: 'breakfast',
          attended: true,
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });
  });

  describe('3. Mode B: Fixed Monthly Mess Fee & Anti-Duplication Enforcement', () => {
    it('sets fixed monthly mess fee without double counting individual meals', async () => {
      vi.spyOn(MessBillingPeriod, 'findOne').mockResolvedValue({
        billingPeriod: '2026-10',
        billingMode: 'fixed',
        fixedFeePaise: 320000, // ₹3,200
        totalCalculatedMessExpensePaise: 320000,
      } as any);

      vi.spyOn(MealRecord, 'findOne').mockResolvedValue(null as any);

      const mockMeal = {
        _id: new mongoose.Types.ObjectId(),
        billingPeriod: '2026-10',
        date: '2026-10-19',
        mealType: 'lunch',
        ratePaise: 5000,
        attended: true,
        costPaise: 0, // Must be 0 because fixed fee already covers it!
        isChargeable: false, // Anti-duplication guarantee
      };

      vi.spyOn(MealRecord, 'create').mockResolvedValue(mockMeal as any);
      vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .post('/api/admin/mess/meals')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({
          billingPeriod: '2026-10',
          date: '2026-10-19',
          mealType: 'lunch',
          attended: true,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.record.isChargeable).toBe(false);
      expect(res.body.data.record.costPaise).toBe(0);
    });

    it('switches billing mode from per_meal to fixed and recalculates meals to non-chargeable', async () => {
      const existingPeriod = {
        _id: new mongoose.Types.ObjectId(),
        billingPeriod: '2026-10',
        billingMode: 'per_meal',
        ratesPaise: { breakfast: 3000, lunch: 4500, snacks: 2000, dinner: 4500 },
        totalCalculatedMessExpensePaise: 14000,
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(MessBillingPeriod, 'findOne').mockResolvedValue(existingPeriod as any);
      const updateManySpy = vi.spyOn(MealRecord, 'updateMany').mockResolvedValue({} as any);
      vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .patch('/api/admin/mess/periods/2026-10')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({
          billingMode: 'fixed',
          fixedFeePaise: 300000, // ₹3,000 fixed
        });

      expect(res.status).toBe(200);
      expect(existingPeriod.billingMode).toBe('fixed');
      expect(existingPeriod.fixedFeePaise).toBe(300000);
      expect(existingPeriod.totalCalculatedMessExpensePaise).toBe(300000);
      expect(updateManySpy).toHaveBeenCalledWith(
        { billingPeriod: '2026-10' },
        { $set: { isChargeable: false, costPaise: 0 } }
      );
    });
  });

  describe('4. Deletion of Meal Record', () => {
    it('deletes meal record and logs audit trail', async () => {
      const mealId = new mongoose.Types.ObjectId();
      vi.spyOn(MealRecord, 'findById').mockResolvedValue({
        _id: mealId,
        billingPeriod: '2026-10',
        date: '2026-10-20',
        mealType: 'dinner',
        isChargeable: false,
      } as any);

      const deleteSpy = vi.spyOn(MealRecord, 'findByIdAndDelete').mockResolvedValue({} as any);
      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .delete(`/api/admin/mess/meals/${mealId}`)
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`]);

      expect(res.status).toBe(200);
      expect(deleteSpy).toHaveBeenCalledWith(mealId.toString());
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'DELETE',
          entityType: 'mess_log',
        })
      );
    });
  });
});
