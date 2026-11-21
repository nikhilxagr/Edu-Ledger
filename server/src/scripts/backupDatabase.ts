import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { createCipheriv, createHash, pbkdf2Sync, randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import '../models/index.js';

function toExtendedJson(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (value instanceof mongoose.Types.ObjectId || (value as any)?._bsontype === 'ObjectID') {
    return { $oid: String(value) };
  }
  if (value instanceof Date) return { $date: value.toISOString() };
  if (Array.isArray(value)) return value.map(toExtendedJson);
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = toExtendedJson(v);
    return out;
  }
  return value;
}

async function main() {
  const backupKey = process.env.BACKUP_ENCRYPTION_KEY || env.JWT_SECRET;
  const outPath =
    process.argv[2] ||
    path.resolve(process.cwd(), `backups/sst-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.mkbak`);

  await connectDatabase(env.MONGODB_URI);
  const db = mongoose.connection.db!;
  const collections = await db.listCollections().toArray();
  const dump: Record<string, unknown[]> = {};

  for (const col of collections) {
    const docs = await db.collection(col.name).find({}).toArray();
    dump[col.name] = docs.map((d) => toExtendedJson(d));
  }

  const jsonPayload = JSON.stringify({
    formatVersion: 1,
    createdAt: new Date().toISOString(),
    collections: dump,
  });
  const compressed = zlib.gzipSync(Buffer.from(jsonPayload, 'utf8'));
  const checksumSha256 = createHash('sha256').update(compressed).digest('hex');

  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const derivedKey = pbkdf2Sync(backupKey, salt, 120_000, 32, 'sha256');
  const cipher = createCipheriv('aes-256-gcm', derivedKey, iv);
  const encrypted = Buffer.concat([cipher.update(compressed), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const envelope = {
    algorithm: 'aes-256-gcm',
    kdf: 'pbkdf2-sha256-120000',
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    checksumSha256,
    ciphertext: encrypted.toString('base64'),
  };

  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, JSON.stringify(envelope, null, 2), 'utf8');
  console.log(`✅ Encrypted backup written to ${outPath} (${collections.length} collections, sha256=${checksumSha256})`);
  await disconnectDatabase();
}

main().catch((err) => {
  console.error('❌ Backup failed:', err);
  process.exit(1);
});
