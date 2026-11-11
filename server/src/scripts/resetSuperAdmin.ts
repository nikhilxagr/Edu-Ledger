import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { hashPassword } from '../services/auth.service.js';
import { logger } from '../utils/logger.js';

/**
 * Super Admin Reset / Update Script
 *
 * Operational Command:
 *   npm run reset:admin
 *
 * Reads SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD, and SUPER_ADMIN_NAME from server/.env
 * and updates or creates the active Super Admin in MongoDB.
 */
export const resetSuperAdmin = async (): Promise<void> => {
  const email = env.SUPER_ADMIN_EMAIL;
  const password = env.SUPER_ADMIN_PASSWORD;
  const displayName = env.SUPER_ADMIN_NAME || 'Primary Super Admin';

  if (!email || !password) {
    console.error('❌ Error: SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be configured in server/.env');
    process.exit(1);
  }

  const normalizedEmail = email.toLowerCase().trim();

  try {
    await connectDatabase(env.MONGODB_URI);
    logger.info('Connected to MongoDB for Super Admin credential reset.');

    const passwordHash = await hashPassword(password);

    // Find any existing Super Admin user
    let admin = await User.findOne({ role: 'super_admin' });

    if (!admin) {
      // Check if user exists with the target email
      admin = await User.findOne({ email: normalizedEmail });
    }

    if (admin) {
      const oldEmail = admin.email;
      admin.email = normalizedEmail;
      admin.displayName = displayName;
      admin.passwordHash = passwordHash;
      admin.role = 'super_admin';
      admin.status = 'active';
      admin.tokenVersion = (admin.tokenVersion || 0) + 1;
      await admin.save();

      await AuditLog.create({
        performedBy: 'credential_reset_script',
        performerEmail: normalizedEmail,
        action: 'UPDATE',
        entityType: 'user',
        entityId: admin._id.toString(),
        changesSummary: `Super Admin credentials updated from ${oldEmail} to ${normalizedEmail}`,
      });

      console.log('\n======================================================');
      console.log('✅ Super Admin credentials updated successfully in MongoDB!');
      console.log(`   Email:       ${normalizedEmail}`);
      console.log(`   Name:        ${displayName}`);
      console.log(`   Role:        super_admin`);
      console.log(`   Password:    (Updated to the value in server/.env)`);
      console.log('======================================================\n');
    } else {
      // Create new Super Admin if none exists
      const newAdmin = await User.create({
        displayName,
        email: normalizedEmail,
        passwordHash,
        role: 'super_admin',
        status: 'active',
      });

      await AuditLog.create({
        performedBy: 'credential_reset_script',
        performerEmail: normalizedEmail,
        action: 'CREATE',
        entityType: 'user',
        entityId: newAdmin._id.toString(),
        changesSummary: `Super Admin provisioned: ${normalizedEmail}`,
      });

      console.log('\n======================================================');
      console.log('✅ Super Admin account created successfully in MongoDB!');
      console.log(`   Email:       ${normalizedEmail}`);
      console.log(`   Name:        ${displayName}`);
      console.log(`   Role:        super_admin`);
      console.log(`   Password:    (Configured from server/.env)`);
      console.log('======================================================\n');
    }
  } catch (error: any) {
    console.error('❌ Failed to update Super Admin credentials:', error.message);
    throw error;
  } finally {
    await disconnectDatabase();
  }
};

// Execute if run directly
resetSuperAdmin()
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
