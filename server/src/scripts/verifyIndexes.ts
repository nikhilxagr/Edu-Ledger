import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import '../models/index.js';

async function main() {
  await connectDatabase(env.MONGODB_URI);
  const modelNames = mongoose.modelNames();
  console.log(`Auditing indexes across ${modelNames.length} Mongoose models...`);
  for (const name of modelNames) {
    const model = mongoose.model(name);
    await model.syncIndexes({ background: false });
    const indexes = await model.collection.indexes();
    console.log(`  ✓ ${name} (${model.collection.collectionName}): ${indexes.length} indexes`);
  }
  await disconnectDatabase();
}

main().catch((err) => {
  console.error('❌ Index verification failed:', err);
  process.exit(1);
});
