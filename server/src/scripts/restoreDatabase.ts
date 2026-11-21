import fs from 'node:fs/promises';
import zlib from 'node:zlib';
import { createDecipheriv, createHash, pbkdf2Sync } from 'node:crypto';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database.js';

function fromExtendedJson(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(fromExtendedJson);
  if (typeof value === 'object') {
    const keys = Object.keys(value);
    if (keys.length === 1 && keys[0] === '$oid') {
      return new mongoose.Types.ObjectId((value as any).$oid);
    }
    if (keys.length === 1 && keys[0] === '$date') {
      return new Date((value as any).$date);
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = fromExtendedJson(v);
    return out;
  }
  return value;
}

async function main() {
  const filePath = process.argv[2];
  if (!filePath) throw new Error('Usage: restoreDatabase <backup-file>');
  const targetUri = process.env.RESTORE_MONGODB_URI;
  const classification = process.env.RESTORE_TARGET_CLASSIFICATION;
  if (!targetUri || classification !== 'isolated-test') {
    throw new Error(
      'Safety guard: Set RESTORE_MONGODB_URI and RESTORE_TARGET_CLASSIFICATION=isolated-test to restore.'
    );
  }
  const backupKey = process.env.BACKUP_ENCRYPTION_KEY || process.env.JWT_SECRET || '';
  if (!backupKey) throw new Error('BACKUP_ENCRYPTION_KEY or JWT_SECRET required.');

  const envelope = JSON.parse(await fs.readFile(filePath, 'utf8'));
  const salt = Buffer.from(envelope.salt, 'base64');
  const iv = Buffer.from(envelope.iv, 'base64');
  const authTag = Buffer.from(envelope.authTag, 'base64');
  const ciphertext = Buffer.from(envelope.ciphertext, 'base64');

  const derivedKey = pbkdf2Sync(backupKey, salt, 120_000, 32, 'sha256');
  const decipher = createDecipheriv('aes-256-gcm', derivedKey, iv);
  decipher.setAuthTag(authTag);
  const compressed = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  const actualHash = createHash('sha256').update(compressed).digest('hex');
  if (actualHash !== envelope.checksumSha256) {
    throw new Error('Backup checksum verification failed.');
  }

  const parsed = JSON.parse(zlib.gunzipSync(compressed).toString('utf8'));
  await connectDatabase(targetUri);
  const db = mongoose.connection.db!;

  for (const [colName, docs] of Object.entries(parsed.collections as Record<string, unknown[]>)) {
    await db.collection(colName).deleteMany({});
    if (docs.length > 0) {
      await db.collection(colName).insertMany(docs.map((d) => fromExtendedJson(d) as any));
    }
  }

  console.log(`✅ Restored ${Object.keys(parsed.collections).length} collections cleanly.`);
  await disconnectDatabase();
}

main().catch((err) => {
  console.error('❌ Restore failed:', err);
  process.exit(1);
});
