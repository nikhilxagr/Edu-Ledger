import { User, IUser } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { hashPassword } from './auth.service.js';
import { studentResolver } from './studentResolver.service.js';
import { assertSafeStudentId } from '../utils/studentId.js';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/errors.js';
import {
  ListUsersQuery,
  ProvisionUserInput,
  ResetUserPasswordInput,
  UpdateUserStatusInput,
} from '../validators/user.validators.js';

function escapeRegex(text: string): string {
  return text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
}

export const listUsers = async (query: ListUsersQuery) => {
  const { page, limit, search, status, role, sortBy, sortOrder } = query;

  const filter: Record<string, any> = {};

  if (status && status !== 'all') {
    filter.status = status;
  }

  if (role && role !== 'all') {
    filter.role = role;
  }

  if (search && search.trim()) {
    const escaped = escapeRegex(search.trim());
    filter.$or = [
      { displayName: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
    ];
  }

  const [total, users, totalAll, totalActive, totalSuspended, totalAdmins] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .select('-passwordHash -__v')
      .sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    User.countDocuments({}),
    User.countDocuments({ status: 'active' }),
    User.countDocuments({ status: 'suspended' }),
    User.countDocuments({ role: 'super_admin' }),
  ]);

  return {
    users,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    },
    stats: {
      total: totalAll,
      active: totalActive,
      suspended: totalSuspended,
      admins: totalAdmins,
    },
  };
};

export const getUserById = async (userId: string) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new NotFoundError(`User with identifier '${userId}' was not found.`);
  }

  const recentActivity = await AuditLog.find({
    $or: [{ entityId: userId, entityType: 'user' }, { performedBy: userId }],
  })
    .sort({ timestamp: -1 })
    .limit(10)
    .lean();

  return {
    user: typeof user.toSafeJSON === 'function' ? user.toSafeJSON() : user,
    recentActivity: recentActivity || [],
  };
};

export const updateUserStatus = async (
  targetUserId: string,
  input: UpdateUserStatusInput,
  actor: IUser,
  ipAddress?: string,
  userAgent?: string
) => {
  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    throw new NotFoundError(`User with identifier '${targetUserId}' was not found.`);
  }

  // Self-suspension protection
  if (actor._id.toString() === targetUser._id.toString() && input.status === 'suspended') {
    throw new BadRequestError(
      'Super Admin cannot suspend their own account. Self-lockout is prohibited.'
    );
  }

  // Last active Super Admin protection
  if (targetUser.role === 'super_admin' && input.status === 'suspended') {
    const activeAdminsCount = await User.countDocuments({
      role: 'super_admin',
      status: 'active',
    });

    if (activeAdminsCount <= 1) {
      throw new BadRequestError(
        'Cannot suspend the last active Super Admin account. At least one active administrator is required to maintain system governance.'
      );
    }
  }

  const previousStatus = targetUser.status;

  // If status did not change, return current user safely
  if (previousStatus === input.status) {
    return targetUser.toSafeJSON();
  }

  targetUser.status = input.status;

  // If suspending, also invalidate active sessions immediately
  if (input.status === 'suspended') {
    targetUser.tokenVersion = (targetUser.tokenVersion || 0) + 1;
    targetUser.sessionsRevokedAt = new Date();
  }

  await targetUser.save();

  // Immutable audit log record
  await AuditLog.create({
    performedBy: actor._id,
    performerEmail: actor.email,
    action: 'UPDATE',
    entityType: 'user',
    entityId: targetUser._id.toString(),
    changesSummary: `User ${targetUser.email} status changed from '${previousStatus}' to '${input.status}'.${
      input.reason ? ` Reason: ${input.reason}` : ''
    }`,
    details: {
      targetEmail: targetUser.email,
      targetRole: targetUser.role,
      previousStatus,
      newStatus: input.status,
      reason: input.reason || null,
      sessionsRevoked: input.status === 'suspended',
    },
    ipAddress,
    userAgent,
  });

  return targetUser.toSafeJSON();
};

export const revokeUserSessions = async (
  targetUserId: string,
  actor: IUser,
  ipAddress?: string,
  userAgent?: string
) => {
  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    throw new NotFoundError(`User with identifier '${targetUserId}' was not found.`);
  }

  targetUser.tokenVersion = (targetUser.tokenVersion || 0) + 1;
  targetUser.sessionsRevokedAt = new Date();
  await targetUser.save();

  await AuditLog.create({
    performedBy: actor._id,
    performerEmail: actor.email,
    action: 'UPDATE',
    entityType: 'user',
    entityId: targetUser._id.toString(),
    changesSummary: `Active sessions invalidated for user: ${targetUser.email}`,
    details: {
      targetEmail: targetUser.email,
      tokenVersion: targetUser.tokenVersion,
      sessionsRevokedAt: targetUser.sessionsRevokedAt,
    },
    ipAddress,
    userAgent,
  });

  return {
    success: true,
    message: `All active sessions for user ${targetUser.email} have been revoked.`,
    sessionsRevokedAt: targetUser.sessionsRevokedAt,
  };
};

export const provisionAccount = async (
  input: ProvisionUserInput,
  actor: IUser,
  ipAddress?: string,
  userAgent?: string
) => {
  const email = input.email.toLowerCase().trim();
  const existing = await User.findOne({ email });
  if (existing) {
    throw new ConflictError(`An account with email '${email}' already exists.`);
  }

  let linkedMemberId: string | null = null;
  if (input.role === 'member') {
    if (!input.memberId) {
      throw new BadRequestError('A studentId (memberId) is required when provisioning a member account.');
    }
    linkedMemberId = assertSafeStudentId(input.memberId);
    await studentResolver.assertKnown(linkedMemberId);
    const alreadyLinked = await User.findOne({ memberId: linkedMemberId });
    if (alreadyLinked) {
      throw new ConflictError(`Student '${linkedMemberId}' already has a linked login account.`);
    }
  }

  const passwordHash = await hashPassword(input.password);
  const created = await User.create({
    displayName: input.displayName.trim(),
    email,
    passwordHash,
    role: input.role,
    memberId: linkedMemberId,
    status: 'active',
    tokenVersion: 0,
  });

  await AuditLog.create({
    performedBy: actor._id,
    performerEmail: actor.email,
    action: 'CREATE',
    entityType: 'user',
    entityId: created._id.toString(),
    changesSummary: `Provisioned ${input.role} account for ${email}${linkedMemberId ? ` (linked to ${linkedMemberId})` : ''}.`,
    details: { role: input.role, memberId: linkedMemberId, email },
    ipAddress,
    userAgent,
  });

  return created.toSafeJSON();
};

export const resetUserPassword = async (
  targetUserId: string,
  input: ResetUserPasswordInput,
  actor: IUser,
  ipAddress?: string,
  userAgent?: string
) => {
  const targetUser = await User.findById(targetUserId);
  if (!targetUser) {
    throw new NotFoundError(`User with identifier '${targetUserId}' was not found.`);
  }

  targetUser.passwordHash = await hashPassword(input.newPassword);
  targetUser.tokenVersion = (targetUser.tokenVersion || 0) + 1;
  targetUser.sessionsRevokedAt = new Date();
  await targetUser.save();

  await AuditLog.create({
    performedBy: actor._id,
    performerEmail: actor.email,
    action: 'UPDATE',
    entityType: 'user',
    entityId: targetUser._id.toString(),
    changesSummary: `Super Admin reset password for ${targetUser.email} and revoked existing sessions.${
      input.reason ? ` Reason: ${input.reason}` : ''
    }`,
    details: { targetEmail: targetUser.email, reason: input.reason || null },
    ipAddress,
    userAgent,
  });

  return targetUser.toSafeJSON();
};
