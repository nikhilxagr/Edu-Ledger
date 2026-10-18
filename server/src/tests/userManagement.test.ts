import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app.js';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { generateAuthToken } from '../services/auth.service.js';

describe('Phase 7: User Management & Admin Controls Suite', () => {
  const adminId = new mongoose.Types.ObjectId();
  const studentId = new mongoose.Types.ObjectId();

  const mockAdminUser = {
    _id: adminId,
    displayName: 'Lead Super Admin',
    email: 'admin@college.edu',
    role: 'super_admin',
    status: 'active',
    tokenVersion: 0,
    save: vi.fn().mockResolvedValue(true),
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
    displayName: 'Priya Verma',
    email: 'priya.verma@college.edu',
    role: 'public_user',
    status: 'active',
    tokenVersion: 0,
    save: vi.fn().mockResolvedValue(true),
    toSafeJSON: () => ({
      _id: studentId.toString(),
      displayName: 'Priya Verma',
      email: 'priya.verma@college.edu',
      role: 'public_user',
      status: 'active',
    }),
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
      email: 'priya.verma@college.edu',
      role: 'public_user',
      tokenVersion: 0,
    });
  });

  describe('1. Role-Based Access Control (RBAC)', () => {
    it('denies unauthenticated visitors access to user management endpoints (401)', async () => {
      const res = await request(app).get('/api/admin/users');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('denies standard public_user access to user management endpoints (403)', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(mockStudentUser as any);

      const res = await request(app)
        .get('/api/admin/users')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('allows Super Admin to list users (200)', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(mockAdminUser as any);
      vi.spyOn(User, 'countDocuments').mockResolvedValue(1 as any);

      const mockQueryChain: any = {
        select: vi.fn().mockReturnThis(),
        sort: vi.fn().mockReturnThis(),
        skip: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        lean: vi.fn().mockResolvedValue([mockStudentUser.toSafeJSON()]),
      };
      vi.spyOn(User, 'find').mockReturnValue(mockQueryChain);

      const res = await request(app)
        .get('/api/admin/users?page=1&limit=10')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.users).toBeInstanceOf(Array);
      expect(res.body.data.pagination.page).toBe(1);
    });
  });

  describe('2. User Retrieval & Validation', () => {
    it('rejects invalid ObjectId formats with 400 Validation Error', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(mockAdminUser as any);

      const res = await request(app)
        .get('/api/admin/users/invalid-id-123')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 404 when user is not found', async () => {
      const nonExistentId = new mongoose.Types.ObjectId();
      vi.spyOn(User, 'findById').mockImplementation(async (id: any) => {
        if (id.toString() === adminId.toString()) return mockAdminUser as any;
        return null;
      });

      const res = await request(app)
        .get(`/api/admin/users/${nonExistentId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('3. Safe Account Status Management (Suspend & Reactivate)', () => {
    it('allows Super Admin to suspend an active student account and logs audit event', async () => {
      const targetUser = {
        _id: studentId,
        displayName: 'Priya Verma',
        email: 'priya.verma@college.edu',
        role: 'public_user',
        status: 'active',
        tokenVersion: 0,
        save: vi.fn().mockResolvedValue(true),
        toSafeJSON: () => ({
          _id: studentId.toString(),
          displayName: 'Priya Verma',
          email: 'priya.verma@college.edu',
          role: 'public_user',
          status: 'suspended',
        }),
      };

      vi.spyOn(User, 'findById').mockImplementation(async (id: any) => {
        if (id.toString() === adminId.toString()) return mockAdminUser as any;
        if (id.toString() === studentId.toString()) return targetUser as any;
        return null;
      });

      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .patch(`/api/admin/users/${studentId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'suspended', reason: 'Violation of dining hall conduct policy' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('suspended');
      expect(targetUser.save).toHaveBeenCalled();
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'UPDATE',
          entityType: 'user',
          entityId: studentId.toString(),
          changesSummary: expect.stringContaining('suspended'),
        })
      );
    });

    it('prevents Super Admin from suspending their own account (Self-lockout protection)', async () => {
      vi.spyOn(User, 'findById').mockResolvedValue(mockAdminUser as any);

      const res = await request(app)
        .patch(`/api/admin/users/${adminId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'suspended', reason: 'Accidental self-suspension' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('cannot suspend their own account');
    });

    it('prevents suspending the last active Super Admin account', async () => {
      const secondAdminId = new mongoose.Types.ObjectId();
      const targetAdmin = {
        _id: secondAdminId,
        displayName: 'Secondary Admin',
        email: 'secondary.admin@college.edu',
        role: 'super_admin',
        status: 'active',
        save: vi.fn(),
      };

      vi.spyOn(User, 'findById').mockImplementation(async (id: any) => {
        if (id.toString() === adminId.toString()) return mockAdminUser as any;
        if (id.toString() === secondAdminId.toString()) return targetAdmin as any;
        return null;
      });

      // Mock only 1 active admin exists in system
      vi.spyOn(User, 'countDocuments').mockResolvedValue(1 as any);

      const res = await request(app)
        .patch(`/api/admin/users/${secondAdminId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'suspended', reason: 'Attempt to suspend last admin' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('last active Super Admin');
    });

    it('immediately rejects requests from suspended user accounts with 403 ACCOUNT_SUSPENDED', async () => {
      const suspendedStudent = {
        _id: studentId,
        displayName: 'Priya Verma',
        email: 'priya.verma@college.edu',
        role: 'public_user',
        status: 'suspended',
      };

      vi.spyOn(User, 'findById').mockResolvedValue(suspendedStudent as any);

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('ACCOUNT_SUSPENDED');
    });
  });

  describe('4. Session Revocation', () => {
    it('revokes user sessions and increments tokenVersion with audit log', async () => {
      const targetUser = {
        _id: studentId,
        displayName: 'Priya Verma',
        email: 'priya.verma@college.edu',
        role: 'public_user',
        status: 'active',
        tokenVersion: 0,
        sessionsRevokedAt: undefined as any,
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(User, 'findById').mockImplementation(async (id: any) => {
        if (id.toString() === adminId.toString()) return mockAdminUser as any;
        if (id.toString() === studentId.toString()) return targetUser as any;
        return null;
      });

      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .post(`/api/admin/users/${studentId}/revoke-sessions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send();

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(targetUser.tokenVersion).toBe(1);
      expect(targetUser.sessionsRevokedAt).toBeInstanceOf(Date);
      expect(targetUser.save).toHaveBeenCalled();
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'UPDATE',
          entityType: 'user',
          entityId: studentId.toString(),
          changesSummary: expect.stringContaining('Active sessions invalidated'),
        })
      );
    });

    it('rejects an outdated session token after tokenVersion is incremented (401 SESSION_REVOKED)', async () => {
      // User in database has tokenVersion: 1
      const updatedUser = {
        _id: studentId,
        displayName: 'Priya Verma',
        email: 'priya.verma@college.edu',
        role: 'public_user',
        status: 'active',
        tokenVersion: 1,
      };

      vi.spyOn(User, 'findById').mockResolvedValue(updatedUser as any);

      // studentToken was signed with tokenVersion: 0
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('SESSION_REVOKED');
    });
  });
});
