import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app.js';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { hashPassword, generateAuthToken } from '../services/auth.service.js';
import { env } from '../config/env.js';

describe('Authentication & RBAC Security Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. User Registration (POST /api/auth/signup)', () => {
    it('successfully registers a new student with public_user role and sets HttpOnly cookie', async () => {
      vi.spyOn(User, 'findOne').mockResolvedValue(null as any);

      const fakeUserId = new mongoose.Types.ObjectId();
      const createdUserMock = {
        _id: fakeUserId,
        displayName: 'Aarav Sharma',
        email: 'aarav.sharma@college.edu',
        role: 'public_user',
        status: 'active',
        passwordHash: '$argon2id$v=19$mockhash',
        toSafeJSON: () => ({
          _id: fakeUserId.toString(),
          displayName: 'Aarav Sharma',
          email: 'aarav.sharma@college.edu',
          role: 'public_user',
          status: 'active',
        }),
      };

      vi.spyOn(User, 'create').mockResolvedValue(createdUserMock as any);
      vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .post('/api/auth/signup')
        .send({
          displayName: 'Aarav Sharma',
          email: 'aarav.sharma@college.edu',
          password: 'StrongStudentPass123!',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('aarav.sharma@college.edu');
      expect(res.body.data.user.role).toBe('public_user');
      expect(res.body.data.user.passwordHash).toBeUndefined(); // Safe response

      // Verify HttpOnly cookie
      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies[0]).toContain(env.COOKIE_NAME);
      expect(cookies[0]).toContain('HttpOnly');
    });

    it('rejects duplicate email registrations with 409 Conflict', async () => {
      vi.spyOn(User, 'findOne').mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
        email: 'existing.student@college.edu',
      } as any);

      const res = await request(app)
        .post('/api/auth/signup')
        .send({
          displayName: 'Duplicate Person',
          email: 'existing.student@college.edu',
          password: 'StrongPassword123!',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
    });

    it('rejects invalid email and weak password with 400 Bad Request', async () => {
      const res = await request(app)
        .post('/api/auth/signup')
        .send({
          displayName: 'A', // Too short
          email: 'not-an-email',
          password: 'weak', // Too short and missing uppercase/number
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toBeDefined();
    });

    it('safely ignores and rejects attempts to forge super_admin role during public signup', async () => {
      vi.spyOn(User, 'findOne').mockResolvedValue(null as any);

      const userCreateSpy = vi.spyOn(User, 'create').mockImplementation(async (userData: any) => {
        return {
          _id: new mongoose.Types.ObjectId(),
          ...userData,
          toSafeJSON: () => ({
            displayName: userData.displayName,
            email: userData.email,
            role: userData.role,
            status: userData.status,
          }),
        } as any;
      });
      vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .post('/api/auth/signup')
        .send({
          displayName: 'Hacker User',
          email: 'hacker@malicious.com',
          password: 'MaliciousPass123!',
          role: 'super_admin', // Attempted privilege escalation
          isAdmin: true,
          permissions: ['ALL'],
        });

      expect(res.status).toBe(201);
      expect(res.body.data.user.role).toBe('public_user'); // Immutably public_user!

      // Verify that User.create was called with role: 'public_user'
      expect(userCreateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          role: 'public_user',
        })
      );
    });
  });

  describe('2. User Login & Logout (POST /api/auth/login & /logout)', () => {
    it('authenticates active user with correct password and returns HttpOnly cookie', async () => {
      const realPassword = 'RealPassword123!';
      const passwordHash = await hashPassword(realPassword);
      const fakeId = new mongoose.Types.ObjectId();

      const userMock = {
        _id: fakeId,
        displayName: 'Aarav Sharma',
        email: 'aarav.sharma@college.edu',
        passwordHash,
        role: 'public_user',
        status: 'active',
        save: vi.fn().mockResolvedValue(true),
        toSafeJSON: () => ({
          _id: fakeId.toString(),
          displayName: 'Aarav Sharma',
          email: 'aarav.sharma@college.edu',
          role: 'public_user',
          status: 'active',
        }),
      };

      vi.spyOn(User, 'findOne').mockResolvedValue(userMock as any);

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'aarav.sharma@college.edu',
          password: realPassword,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('aarav.sharma@college.edu');
      expect(res.body.data.user.passwordHash).toBeUndefined();

      const cookies = res.headers['set-cookie'];
      expect(cookies[0]).toContain(env.COOKIE_NAME);
      expect(cookies[0]).toContain('HttpOnly');
    });

    it('rejects incorrect password with generic 401 Unauthorized', async () => {
      const passwordHash = await hashPassword('CorrectPassword123!');

      vi.spyOn(User, 'findOne').mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
        email: 'student@college.edu',
        passwordHash,
        status: 'active',
      } as any);

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'student@college.edu',
          password: 'WrongPassword999!',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
      expect(res.body.error.message).toBe('Invalid email address or password.');
    });

    it('rejects non-existent user with generic 401 Unauthorized', async () => {
      vi.spyOn(User, 'findOne').mockResolvedValue(null as any);

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@college.edu',
          password: 'SomePassword123!',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('rejects suspended accounts with 403 Forbidden', async () => {
      const password = 'StudentPass123!';
      const passwordHash = await hashPassword(password);

      vi.spyOn(User, 'findOne').mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
        email: 'suspended@college.edu',
        passwordHash,
        status: 'suspended', // Suspended account
      } as any);

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'suspended@college.edu',
          password,
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('ACCOUNT_SUSPENDED');
    });

    it('clears the authentication cookie on logout', async () => {
      const res = await request(app).post('/api/auth/logout');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies[0]).toContain(`${env.COOKIE_NAME}=;`); // Cleared cookie
    });
  });

  describe('3. Super Admin Gateway Authentication (POST /api/auth/admin/login)', () => {
    it('authenticates verified Super Admin and logs audit trail', async () => {
      const adminPass = 'SuperAdminPass123!';
      const passwordHash = await hashPassword(adminPass);
      const adminId = new mongoose.Types.ObjectId();

      const adminMock = {
        _id: adminId,
        displayName: 'Warden Ramesh',
        email: 'admin@studenttracker.local',
        passwordHash,
        role: 'super_admin',
        status: 'active',
        save: vi.fn().mockResolvedValue(true),
        toSafeJSON: () => ({
          _id: adminId.toString(),
          displayName: 'Warden Ramesh',
          email: 'admin@studenttracker.local',
          role: 'super_admin',
          status: 'active',
        }),
      };

      vi.spyOn(User, 'findOne').mockResolvedValue(adminMock as any);
      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .post('/api/auth/admin/login')
        .send({
          email: 'admin@studenttracker.local',
          password: adminPass,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('super_admin');
      expect(auditSpy).toHaveBeenCalled();
    });

    it('rejects regular public_user trying to authenticate via Super Admin endpoint', async () => {
      const studentPass = 'StudentPass123!';
      const passwordHash = await hashPassword(studentPass);

      vi.spyOn(User, 'findOne').mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
        email: 'regular.student@college.edu',
        passwordHash,
        role: 'public_user', // Regular student
        status: 'active',
      } as any);

      const res = await request(app)
        .post('/api/auth/admin/login')
        .send({
          email: 'regular.student@college.edu',
          password: studentPass,
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(res.body.error.message).toContain('Super Admin credentials required');
    });
  });

  describe('4. Session Restoration & Profile (GET /api/auth/me)', () => {
    it('restores profile from valid HttpOnly session cookie', async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const token = generateAuthToken({
        userId: fakeId.toString(),
        email: 'aarav.sharma@college.edu',
        role: 'public_user',
      });

      vi.spyOn(User, 'findById').mockResolvedValue({
        _id: fakeId,
        displayName: 'Aarav Sharma',
        email: 'aarav.sharma@college.edu',
        role: 'public_user',
        status: 'active',
        toSafeJSON: () => ({
          _id: fakeId.toString(),
          displayName: 'Aarav Sharma',
          email: 'aarav.sharma@college.edu',
          role: 'public_user',
        }),
      } as any);

      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`${env.COOKIE_NAME}=${token}`]);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('aarav.sharma@college.edu');
    });

    it('rejects request with missing session cookie (401 Unauthorized)', async () => {
      const res = await request(app).get('/api/auth/me');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects request with malformed/expired token (401 Unauthorized)', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`${env.COOKIE_NAME}=invalid_or_expired_jwt_token`]);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_TOKEN');
    });
  });

  describe('5. Role-Based Access Control on Protected Routes (GET /api/auth/admin/verify)', () => {
    it('denies access to public visitor without credentials (401 Unauthorized)', async () => {
      const res = await request(app).get('/api/auth/admin/verify');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('denies access to authenticated regular user (403 Forbidden)', async () => {
      const studentId = new mongoose.Types.ObjectId();
      const token = generateAuthToken({
        userId: studentId.toString(),
        email: 'student@college.edu',
        role: 'public_user',
      });

      vi.spyOn(User, 'findById').mockResolvedValue({
        _id: studentId,
        email: 'student@college.edu',
        role: 'public_user',
        status: 'active',
      } as any);

      const res = await request(app)
        .get('/api/auth/admin/verify')
        .set('Cookie', [`${env.COOKIE_NAME}=${token}`]);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('grants access to authenticated Super Admin (200 OK)', async () => {
      const adminId = new mongoose.Types.ObjectId();
      const token = generateAuthToken({
        userId: adminId.toString(),
        email: 'admin@studenttracker.local',
        role: 'super_admin',
      });

      vi.spyOn(User, 'findById').mockResolvedValue({
        _id: adminId,
        email: 'admin@studenttracker.local',
        role: 'super_admin',
        status: 'active',
        toSafeJSON: () => ({
          _id: adminId.toString(),
          email: 'admin@studenttracker.local',
          role: 'super_admin',
        }),
      } as any);

      const res = await request(app)
        .get('/api/auth/admin/verify')
        .set('Cookie', [`${env.COOKIE_NAME}=${token}`]);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.role).toBe('super_admin');
    });
  });
});
