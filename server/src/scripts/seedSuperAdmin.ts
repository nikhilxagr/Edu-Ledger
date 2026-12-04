import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { hashPassword } from '../services/auth.service.js';
import { logger } from '../utils/logger.js';

/**
 * Super Admin Provisioning CLI Script
 *
 * Operational Command:
 *   npm run seed:admin --workspace=server
 *
 * Security Invariants:
 * 1. Reads credentials strictly from protected environment variables (SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD).
 * 2. Never prints plaintext passwords to stdout/stderr.
 * 3. Fails closed: If an active Super Admin already exists in the database, this script terminates
 *    without mutating or overwriting the existing account.
 * 4. Immutably records the provisioning event in AuditLog.
 */
export const ensureSuperAdminProvisioned = async (
  source: 'bootstrap_cli_script' | 'server_startup' = 'bootstrap_cli_script'
): Promise<void> => {
  const email = env.SUPER_ADMIN_EMAIL;
  const password = env.SUPER_ADMIN_PASSWORD;
  const displayName = env.SUPER_ADMIN_NAME || 'Primary Super Admin';

  if (!email || !password) {
    if (source === 'server_startup') {
      logger.info('Skipping automatic Super Admin provisioning: credentials not set in environment.');
      return;
    }
    logger.error(
      'Super Admin provisioning aborted: SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be configured in environment.'
    );
    throw new Error(
      'Missing required provisioning environment variables. Please set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD in server/.env before running this script.'
    );
  }

  const normalizedEmail = email.toLowerCase().trim();

  // Check if ANY Super Admin already exists (fail-closed: never overwrite existing admin)
  const existingSuperAdmin = await User.findOne({ role: 'super_admin' });
  if (existingSuperAdmin) {
    if (source === 'bootstrap_cli_script') {
      logger.warn(
        'Security guard triggered: A Super Admin account already exists in the system. Automated overwrite is strictly disallowed.',
        { existingEmail: existingSuperAdmin.email }
      );
      console.log(
        `⚠️  Super Admin provisioning aborted: An existing administrator (${existingSuperAdmin.email}) is already configured.`
      );
      console.log('To recover administrator credentials, contact your systems security operator.');
    }
    return;
  }

  // Check if the target email is already used by a regular user
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    logger.warn(
      'An account with this email already exists as a non-admin user. Aborting provisioning to prevent accidental privilege alteration.'
    );
    throw new Error(`Email ${normalizedEmail} is already registered as a non-admin account.`);
  }

  // Hash password with Argon2id
  const passwordHash = await hashPassword(password);

  // Create the Super Admin account
  const superAdmin = await User.create({
    displayName,
    email: normalizedEmail,
    passwordHash,
    role: 'super_admin',
    status: 'active',
  });

  // Record immutable audit entry
  await AuditLog.create({
    performedBy: source,
    performerEmail: normalizedEmail,
    action: 'CREATE',
    entityType: 'user',
    entityId: superAdmin._id.toString(),
    changesSummary: `Super Admin provisioned via ${source}: ${normalizedEmail}`,
  });

  logger.info('Super Admin provisioned successfully.', {
    adminId: superAdmin._id.toString(),
    email: superAdmin.email,
    role: superAdmin.role,
  });

  if (source === 'bootstrap_cli_script') {
    console.log('✅ Super Admin account provisioned successfully.');
    console.log(`   Email: ${superAdmin.email}`);
    console.log(`   Role:  ${superAdmin.role}`);
    console.log('   Status: active');
  }
};

export const seedSuperAdmin = async (): Promise<void> => {
  try {
    await connectDatabase(env.MONGODB_URI);
    logger.info('Connected to MongoDB for Super Admin provisioning verification.');
    await ensureSuperAdminProvisioned('bootstrap_cli_script');
  } catch (error: any) {
    logger.error('Super Admin provisioning failed', { error: error.message });
    throw error;
  } finally {
    await disconnectDatabase();
  }
};

// Execute if invoked directly from CLI
if (process.argv[1] && process.argv[1].includes('seedSuperAdmin')) {
  seedSuperAdmin()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Fatal provisioning error:', err.message);
      process.exit(1);
    });
}
