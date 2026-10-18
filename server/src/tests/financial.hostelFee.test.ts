import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app.js';
import { HostelFeeRecord } from '../models/HostelFeeRecord.js';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { generateAuthToken } from '../services/auth.service.js';
import { env } from '../config/env.js';

describe('Module A: Hostel Accommodation Fee Management & RBAC', () => {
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

  describe('1. Access Control & Authorization', () => {
    it('rejects public visitor with 401 Unauthorized', async () => {
      const res = await request(app).get('/api/admin/hostel-fees');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects registered student with 403 Forbidden', async () => {
      const res = await request(app)
        .post('/api/admin/hostel-fees')
        .set('Cookie', [`${env.COOKIE_NAME}=${studentToken}`])
        .send({
          billingPeriod: '2026-10',
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('2. Super Admin Fee Record Lifecycle & Data Integrity', () => {
    it('creates a hostel fee record with default amount (260000 paise = ₹2,600) and logs audit trail', async () => {
      vi.spyOn(HostelFeeRecord, 'findOne').mockResolvedValue(null as any);

      const fakeFeeId = new mongoose.Types.ObjectId();
      const mockCreated = {
        _id: fakeFeeId,
        billingPeriod: '2026-10',
        amountPaise: 260000,
        status: 'pending',
        isOverridden: false,
      };

      const createSpy = vi.spyOn(HostelFeeRecord, 'create').mockResolvedValue(mockCreated as any);
      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .post('/api/admin/hostel-fees')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({
          billingPeriod: '2026-10',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.record.amountPaise).toBe(260000); // Baseline ₹2,600
      expect(res.body.data.record.billingPeriod).toBe('2026-10');

      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          billingPeriod: '2026-10',
          amountPaise: 260000,
          status: 'pending',
        })
      );

      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CREATE',
          entityType: 'hostel_fee',
        })
      );
    });

    it('prevents duplicate hostel fee records for the same billing period (409 Conflict)', async () => {
      vi.spyOn(HostelFeeRecord, 'findOne').mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
        billingPeriod: '2026-10',
      } as any);

      const res = await request(app)
        .post('/api/admin/hostel-fees')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({
          billingPeriod: '2026-10',
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('updates payment status and records payment information without altering historical baseline', async () => {
      const feeId = new mongoose.Types.ObjectId();
      const existingFee = {
        _id: feeId,
        billingPeriod: '2026-10',
        amountPaise: 260000,
        status: 'pending',
        paidDate: undefined as any,
        receiptReference: undefined as any,
        isOverridden: false,
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(HostelFeeRecord, 'findById').mockResolvedValue(existingFee as any);
      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .patch(`/api/admin/hostel-fees/${feeId}`)
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({
          status: 'paid',
          paidDate: '2026-10-05T10:00:00.000Z',
          receiptReference: 'REC-OCT-2026-001',
          remarks: 'Paid via campus ERP portal',
        });

      expect(res.status).toBe(200);
      expect(existingFee.status).toBe('paid');
      expect(existingFee.receiptReference).toBe('REC-OCT-2026-001');
      expect(existingFee.save).toHaveBeenCalled();
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'UPDATE',
          entityType: 'hostel_fee',
        })
      );
    });

    it('flags overridden amount when fee differs from default ₹2,600', async () => {
      const feeId = new mongoose.Types.ObjectId();
      const existingFee = {
        _id: feeId,
        billingPeriod: '2026-11',
        amountPaise: 260000,
        status: 'pending',
        isOverridden: false,
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(HostelFeeRecord, 'findById').mockResolvedValue(existingFee as any);
      vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .patch(`/api/admin/hostel-fees/${feeId}`)
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({
          amountPaise: 280000, // Adjusted to ₹2,800
        });

      expect(res.status).toBe(200);
      expect(existingFee.amountPaise).toBe(280000);
      expect(existingFee.isOverridden).toBe(true);
    });

    it('deletes a hostel fee record with audit log tracking', async () => {
      const feeId = new mongoose.Types.ObjectId();
      vi.spyOn(HostelFeeRecord, 'findById').mockResolvedValue({
        _id: feeId,
        billingPeriod: '2026-12',
        amountPaise: 260000,
      } as any);

      const deleteSpy = vi.spyOn(HostelFeeRecord, 'findByIdAndDelete').mockResolvedValue({} as any);
      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .delete(`/api/admin/hostel-fees/${feeId}`)
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`]);

      expect(res.status).toBe(200);
      expect(deleteSpy).toHaveBeenCalledWith(feeId.toString());
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'DELETE',
          entityType: 'hostel_fee',
        })
      );
    });
  });
});
