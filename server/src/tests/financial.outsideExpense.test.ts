import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app.js';
import { OutsideExpense } from '../models/OutsideExpense.js';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { generateAuthToken } from '../services/auth.service.js';
import { env } from '../config/env.js';

describe('Module C: Outside Hostel Spending & Data Integrity', () => {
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
      const res = await request(app).get('/api/admin/outside-expenses');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects registered student from mutating expenses with 403 Forbidden', async () => {
      const res = await request(app)
        .post('/api/admin/outside-expenses')
        .set('Cookie', [`${env.COOKIE_NAME}=${studentToken}`])
        .send({
          title: 'Midnight Biryani',
          amountPaise: 25000,
          category: 'food_delivery',
          date: '2026-10-18',
          paymentMethod: 'upi',
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('2. Expense Creation & Validation', () => {
    it('creates an outside expense with positive paise amount and records audit log', async () => {
      const fakeExpenseId = new mongoose.Types.ObjectId();
      const mockCreated = {
        _id: fakeExpenseId,
        title: 'College Canteen Samosa & Chai',
        amountPaise: 4000, // ₹40.00
        category: 'snacks',
        date: '2026-10-18',
        billingPeriod: '2026-10',
        paymentMethod: 'upi',
        createdBy: superAdminId,
      };

      vi.spyOn(OutsideExpense, 'create').mockResolvedValue(mockCreated as any);
      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .post('/api/admin/outside-expenses')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({
          title: 'College Canteen Samosa & Chai',
          amountPaise: 4000,
          category: 'snacks',
          date: '2026-10-18',
          paymentMethod: 'upi',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.expense.amountPaise).toBe(4000);
      expect(res.body.data.expense.category).toBe('snacks');
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CREATE',
          entityType: 'outside_expense',
        })
      );
    });

    it('rejects invalid or non-positive amount with 400 Bad Request', async () => {
      const res = await request(app)
        .post('/api/admin/outside-expenses')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({
          title: 'Negative Amount Test',
          amountPaise: -500, // Invalid negative
          category: 'groceries',
          date: '2026-10-18',
          paymentMethod: 'cash',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects invalid category with 400 Bad Request', async () => {
      const res = await request(app)
        .post('/api/admin/outside-expenses')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({
          title: 'Invalid Category Test',
          amountPaise: 15000,
          category: 'invalid_category_name',
          date: '2026-10-18',
          paymentMethod: 'cash',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('3. Listing, Filtering, and Pagination', () => {
    it('returns filtered and paginated expenses with aggregated total paise', async () => {
      const mockExpenses = [
        {
          _id: new mongoose.Types.ObjectId(),
          title: 'Grocery Mart Items',
          amountPaise: 125000,
          category: 'groceries',
          date: '2026-10-15',
          paymentMethod: 'upi',
        },
      ];

      vi.spyOn(OutsideExpense, 'countDocuments').mockResolvedValue(1 as any);
      vi.spyOn(OutsideExpense, 'find').mockReturnValue({
        sort: vi.fn().mockReturnValue({
          skip: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue(mockExpenses),
          }),
        }),
      } as any);
      vi.spyOn(OutsideExpense, 'aggregate').mockResolvedValue([{ totalAmountPaise: 125000 }] as any);

      const res = await request(app)
        .get('/api/admin/outside-expenses?category=groceries&search=Grocery')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`]);

      expect(res.status).toBe(200);
      expect(res.body.data.expenses).toHaveLength(1);
      expect(res.body.data.pagination.total).toBe(1);
      expect(res.body.data.pagination.totalAmountPaise).toBe(125000);
    });
  });

  describe('4. Expense Updates and Deletion', () => {
    it('updates an existing expense and logs audit trail', async () => {
      const expenseId = new mongoose.Types.ObjectId();
      const existing = {
        _id: expenseId,
        title: 'Original Title',
        amountPaise: 15000,
        category: 'dining_out',
        date: '2026-10-10',
        paymentMethod: 'cash',
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(OutsideExpense, 'findById').mockResolvedValue(existing as any);
      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .patch(`/api/admin/outside-expenses/${expenseId}`)
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({
          title: 'Updated Feast with Friends',
          amountPaise: 18000,
        });

      expect(res.status).toBe(200);
      expect(existing.title).toBe('Updated Feast with Friends');
      expect(existing.amountPaise).toBe(18000);
      expect(existing.save).toHaveBeenCalled();
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'UPDATE',
          entityType: 'outside_expense',
        })
      );
    });

    it('deletes an outside expense and tracks in audit log', async () => {
      const expenseId = new mongoose.Types.ObjectId();
      vi.spyOn(OutsideExpense, 'findById').mockResolvedValue({
        _id: expenseId,
        title: 'Cancelled Order',
        amountPaise: 25000,
      } as any);

      const deleteSpy = vi.spyOn(OutsideExpense, 'findByIdAndDelete').mockResolvedValue({} as any);
      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .delete(`/api/admin/outside-expenses/${expenseId}`)
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`]);

      expect(res.status).toBe(200);
      expect(deleteSpy).toHaveBeenCalledWith(expenseId.toString());
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'DELETE',
          entityType: 'outside_expense',
        })
      );
    });
  });
});
