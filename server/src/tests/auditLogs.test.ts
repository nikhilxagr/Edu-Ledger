import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app.js';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { generateAuthToken } from '../services/auth.service.js';

describe('Phase 7: Administrative Audit Log Suite', () => {
  const adminId = new mongoose.Types.ObjectId();
  const studentId = new mongoose.Types.ObjectId();
  const logId = new mongoose.Types.ObjectId();

  const mockAdminUser = {
    _id: adminId,
    displayName: 'Lead Super Admin',
    email: 'admin@college.edu',
    role: 'super_admin',
    status: 'active',
    tokenVersion: 0,
    toSafeJSON: () => ({
      _id: adminId.toString(),
      displayName: 'Lead Super Admin',
      email: 'admin@college.edu',
      role: 'super_admin',
      status: 'active',
    }),
  };

  const mockStudentUser = {
    _id: studentId,
    displayName: 'Rahul Patel',
    email: 'rahul.patel@college.edu',
    role: 'public_user',
    status: 'active',
    tokenVersion: 0,
    toSafeJSON: () => ({
      _id: studentId.toString(),
      displayName: 'Rahul Patel',
      email: 'rahul.patel@college.edu',
      role: 'public_user',
      status: 'active',
    }),
  };

  const mockAuditEntry = {
    _id: logId,
    performedBy: adminId,
    performerEmail: 'admin@college.edu',
    action: 'UPDATE',
    entityType: 'budget',
    entityId: '2026-10',
    changesSummary: 'Updated monthly budget allocation to ₹8,500.00',
    details: { totalBudgetPaise: 850000 },
    ipAddress: '127.0.0.1',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    timestamp: new Date('2026-10-18T10:00:00.000Z'),
    createdAt: new Date('2026-10-18T10:00:00.000Z'),
  };

  let adminToken: string;
  let studentToken: string;

  beforeEach(() => {
    vi.restoreAllMocks();

    adminToken = generateAuthToken({
      userId: adminId.toString(),
      email: 'admin@college.edu',
      role: 'super_admin',
      tokenVersion: 0,
    });

    studentToken = generateAuthToken({
      userId: studentId.toString(),
      email: 'rahul.patel@college.edu',
      role: 'public_user',
      tokenVersion: 0,
    });
  });

  describe('1. Role-Based Access Control (RBAC)', () => {
    it('denies unauthenticated visitors from accessing audit logs (401)', async () => {
      const res = await request(app).get('/api/admin/audit-logs');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('denies regular public_user from accessing audit logs (403)', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(mockStudentUser as any);

      const res = await request(app)
        .get('/api/admin/audit-logs')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('allows authorized Super Admin to query audit logs (200)', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(mockAdminUser as any);
      vi.spyOn(AuditLog, 'countDocuments').mockResolvedValue(1 as any);

      const mockQueryChain: any = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([mockAuditEntry]),
      };
      vi.spyOn(AuditLog, 'find').mockReturnValue(mockQueryChain);

      const res = await request(app)
        .get('/api/admin/audit-logs?page=1&limit=20')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.logs).toBeInstanceOf(Array);
      expect(res.body.data.pagination.total).toBe(1);
      expect(res.body.data.stats.totalEvents).toBe(1);
    });
  });

  describe('2. Query Filtering & Validation', () => {
    it('rejects invalid date range where startDate is after endDate (400)', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(mockAdminUser as any);

      const res = await request(app)
        .get('/api/admin/audit-logs?startDate=2026-10-20&endDate=2026-10-10')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('filters audit logs by action and entityType', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(mockAdminUser as any);
      vi.spyOn(AuditLog, 'countDocuments').mockResolvedValue(1 as any);

      const mockQueryChain: any = {
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([mockAuditEntry]),
      };
      const findSpy = vi.spyOn(AuditLog, 'find').mockReturnValue(mockQueryChain);

      const res = await request(app)
        .get('/api/admin/audit-logs?action=UPDATE&entityType=budget')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(findSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'UPDATE',
          entityType: 'budget',
        })
      );
    });
  });

  describe('3. Single Log Inspection & Aggregate Statistics', () => {
    it('returns full audit log payload by validated logId', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(mockAdminUser as any);

      const mockFindByIdChain: any = {
        lean: vi.fn().mockResolvedValue(mockAuditEntry),
      };
      vi.spyOn(AuditLog, 'findById').mockReturnValue(mockFindByIdChain);

      const res = await request(app)
        .get(`/api/admin/audit-logs/${logId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.action).toBe('UPDATE');
      expect(res.body.data.entityId).toBe('2026-10');
      expect(res.body.data.changesSummary).toContain('budget allocation');
    });

    it('returns 404 for non-existent logId', async () => {
      const nonExistentId = new mongoose.Types.ObjectId();
      vi.spyOn(User, 'findById').mockResolvedValue(mockAdminUser as any);

      const mockFindByIdChain: any = {
        lean: vi.fn().mockResolvedValue(null),
      };
      vi.spyOn(AuditLog, 'findById').mockReturnValue(mockFindByIdChain);

      const res = await request(app)
        .get(`/api/admin/audit-logs/${nonExistentId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('returns audit log aggregate statistics', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(mockAdminUser as any);

      vi.spyOn(AuditLog, 'aggregate').mockImplementation(async (pipeline: any) => {
        if (pipeline[0]?.$group?._id === '$action') {
          return [
            { _id: 'UPDATE', count: 12 },
            { _id: 'CREATE', count: 8 },
          ];
        }
        return [
          { _id: 'budget', count: 6 },
          { _id: 'user', count: 4 },
        ];
      });
      vi.spyOn(AuditLog, 'countDocuments').mockResolvedValue(20 as any);

      const res = await request(app)
        .get('/api/admin/audit-logs/stats')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.total).toBe(20);
      expect(res.body.data.byAction.UPDATE).toBe(12);
      expect(res.body.data.byEntity.budget).toBe(6);
    });
  });

  describe('4. Immutability & Anti-Tampering Standard', () => {
    it('disallows modifying or deleting audit logs (no PUT, PATCH, DELETE endpoints exposed)', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(mockAdminUser as any);

      const patchRes = await request(app)
        .patch(`/api/admin/audit-logs/${logId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ changesSummary: 'Tampered summary' });

      expect(patchRes.status).toBe(404);

      const deleteRes = await request(app)
        .delete(`/api/admin/audit-logs/${logId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(deleteRes.status).toBe(404);
    });
  });
});
