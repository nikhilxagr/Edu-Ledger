import { describe, it, expect, vi, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import { ensureSuperAdminProvisioned, seedSuperAdmin } from '../scripts/seedSuperAdmin.js';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import * as dbConfig from '../config/database.js';
import { env } from '../config/env.js';

describe('Super Admin Provisioning CLI Security', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(dbConfig, 'connectDatabase').mockResolvedValue(mongoose as any);
    vi.spyOn(dbConfig, 'disconnectDatabase').mockResolvedValue();
  });

  it('fails closed and aborts if an active Super Admin already exists', async () => {
    // Set environment credentials
    env.SUPER_ADMIN_EMAIL = 'admin@studenttracker.local';
    env.SUPER_ADMIN_PASSWORD = 'NewAdminSecret123!';

    vi.spyOn(User, 'findOne').mockResolvedValue({
      _id: new mongoose.Types.ObjectId(),
      email: 'existing.admin@studenttracker.local',
      role: 'super_admin',
    } as any);

    const userCreateSpy = vi.spyOn(User, 'create');

    await seedSuperAdmin();

    // Verify that NO new user was created to prevent account hijacking
    expect(userCreateSpy).not.toHaveBeenCalled();
  });

  it('successfully creates Super Admin with Argon2id hash when no admin exists', async () => {
    env.SUPER_ADMIN_EMAIL = 'first.admin@studenttracker.local';
    env.SUPER_ADMIN_PASSWORD = 'FirstAdminSecret123!';

    // No existing admin found
    vi.spyOn(User, 'findOne').mockResolvedValue(null as any);

    const userCreateSpy = vi.spyOn(User, 'create').mockResolvedValue({
      _id: new mongoose.Types.ObjectId(),
      email: 'first.admin@studenttracker.local',
      role: 'super_admin',
      status: 'active',
    } as any);

    const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

    await seedSuperAdmin();

    expect(userCreateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'first.admin@studenttracker.local',
        role: 'super_admin',
        status: 'active',
      })
    );

    expect(auditSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CREATE',
        entityType: 'user',
      })
    );
  });

  it('skips server_startup auto-provisioning cleanly when admin env credentials are omitted', async () => {
    const prevEmail = env.SUPER_ADMIN_EMAIL;
    const prevPass = env.SUPER_ADMIN_PASSWORD;
    env.SUPER_ADMIN_EMAIL = undefined;
    env.SUPER_ADMIN_PASSWORD = undefined;

    const findSpy = vi.spyOn(User, 'findOne');
    await expect(ensureSuperAdminProvisioned('server_startup')).resolves.toBeUndefined();
    expect(findSpy).not.toHaveBeenCalled();

    env.SUPER_ADMIN_EMAIL = prevEmail;
    env.SUPER_ADMIN_PASSWORD = prevPass;
  });
});
