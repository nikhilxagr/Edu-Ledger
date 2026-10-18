import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app.js';
import { MonthlyBudget } from '../models/MonthlyBudget.js';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { generateAuthToken } from '../services/auth.service.js';
import { env } from '../config/env.js';

describe('Phase 5: Monthly Budget Management & RBAC', () => {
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
      const res = await request(app).get('/api/admin/budgets');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects registered student from mutating budgets with 403 Forbidden', async () => {
      const res = await request(app)
        .post('/api/admin/budgets')
        .set('Cookie', [`${env.COOKIE_NAME}=${studentToken}`])
        .send({
          billingPeriod: '2026-10',
          totalBudgetPaise: 800000,
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('2. Budget Lifecycle & Data Integrity', () => {
    it('creates a monthly budget with positive paise and records audit log', async () => {
      vi.spyOn(MonthlyBudget, 'findOne').mockResolvedValue(null as any);

      const fakeBudgetId = new mongoose.Types.ObjectId();
      const mockCreated = {
        _id: fakeBudgetId,
        billingPeriod: '2026-10',
        totalBudgetPaise: 800000, // ₹8,000.00
        categoryBudgetsPaise: {
          hostelAccommodationPaise: 260000,
          hostelMessPaise: 300000,
          restaurantsPaise: 80000,
          streetFoodPaise: 50000,
        },
        notes: 'Target ceiling for mid-term month',
      };

      const createSpy = vi.spyOn(MonthlyBudget, 'create').mockResolvedValue(mockCreated as any);
      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .post('/api/admin/budgets')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({
          billingPeriod: '2026-10',
          totalBudgetPaise: 800000,
          categoryBudgetsPaise: {
            hostelAccommodationPaise: 260000,
            hostelMessPaise: 300000,
            restaurantsPaise: 80000,
            streetFoodPaise: 50000,
          },
          notes: 'Target ceiling for mid-term month',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.budget.totalBudgetPaise).toBe(800000);
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          billingPeriod: '2026-10',
          totalBudgetPaise: 800000,
        })
      );
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CREATE',
          entityType: 'budget',
        })
      );
    });

    it('prevents duplicate budget records for the same billing period (409 Conflict)', async () => {
      vi.spyOn(MonthlyBudget, 'findOne').mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
        billingPeriod: '2026-10',
        totalBudgetPaise: 800000,
      } as any);

      const res = await request(app)
        .post('/api/admin/budgets')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({
          billingPeriod: '2026-10',
          totalBudgetPaise: 850000,
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('rejects invalid or non-positive budget amount with 400 Bad Request', async () => {
      const res = await request(app)
        .post('/api/admin/budgets')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({
          billingPeriod: '2026-10',
          totalBudgetPaise: -5000, // Invalid negative
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('updates existing budget and creates audit log entry', async () => {
      const existing = {
        _id: new mongoose.Types.ObjectId(),
        billingPeriod: '2026-10',
        totalBudgetPaise: 800000,
        categoryBudgetsPaise: {},
        notes: 'Initial target',
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(MonthlyBudget, 'findOne').mockResolvedValue(existing as any);
      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .patch('/api/admin/budgets/2026-10')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({
          totalBudgetPaise: 900000, // Increased to ₹9,000.00
          notes: 'Adjusted for fest month',
        });

      expect(res.status).toBe(200);
      expect(existing.totalBudgetPaise).toBe(900000);
      expect(existing.notes).toBe('Adjusted for fest month');
      expect(existing.save).toHaveBeenCalled();
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'UPDATE',
          entityType: 'budget',
        })
      );
    });

    it('deletes monthly budget and tracks deletion in audit log', async () => {
      const budgetId = new mongoose.Types.ObjectId();
      vi.spyOn(MonthlyBudget, 'findOne').mockResolvedValue({
        _id: budgetId,
        billingPeriod: '2026-12',
        totalBudgetPaise: 750000,
      } as any);

      const deleteSpy = vi.spyOn(MonthlyBudget, 'findOneAndDelete').mockResolvedValue({} as any);
      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .delete('/api/admin/budgets/2026-12')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`]);

      expect(res.status).toBe(200);
      expect(deleteSpy).toHaveBeenCalledWith({ billingPeriod: '2026-12' });
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'DELETE',
          entityType: 'budget',
        })
      );
    });
  });
});
