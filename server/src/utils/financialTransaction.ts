import mongoose, { ClientSession } from 'mongoose';
import { logger } from './logger.js';

export function isTransientTransactionError(error: any): boolean {
  return Boolean(
    error?.errorLabels?.has?.('TransientTransactionError') ||
      error?.errorLabelSet?.has?.('TransientTransactionError') ||
      error?.code === 112 ||
      (typeof error?.message === 'string' &&
        (error.message.includes('WriteConflict') || error.message.includes('catalog changes')))
  );
}

function isUnsupportedTransactionTopologyError(error: any): boolean {
  const msg = String(error?.message || '');
  return (
    msg.includes('Transaction numbers are only allowed on a replica set member or mongos') ||
    msg.includes('Transactions are not supported') ||
    msg.includes('replica set')
  );
}

/**
 * Runs multi-document financial mutations inside a MongoDB ACID transaction when supported,
 * with jittered retry on transient conflicts and graceful standalone fallback in dev/unit tests.
 */
export async function runFinancialTransaction<T>(
  work: (session: ClientSession | null) => Promise<T>,
  options: {
    maxRetries?: number;
    retryOnDuplicateKey?: boolean;
    allowStandaloneFallback?: boolean;
  } = {}
): Promise<T> {
  const {
    maxRetries = 5,
    retryOnDuplicateKey = false,
    allowStandaloneFallback = true,
  } = options;

  if (!mongoose.connection || mongoose.connection.readyState !== 1) {
    if (allowStandaloneFallback) {
      return work(null);
    }
    const err: any = new Error('Financial transaction unavailable. Database connection required.');
    err.statusCode = 503;
    throw err;
  }

  for (let attempt = 0; attempt < maxRetries; attempt += 1) {
    let session: ClientSession | null = null;
    let transactionStarted = false;

    try {
      session = await mongoose.startSession();
      session.startTransaction();
      transactionStarted = true;
      const result = await work(session);
      await session.commitTransaction();
      return result;
    } catch (error: any) {
      if (session?.inTransaction()) {
        await session.abortTransaction().catch(() => {});
      }

      if (isUnsupportedTransactionTopologyError(error)) {
        if (allowStandaloneFallback) {
          logger.warn('MongoDB standalone topology detected; executing without replica-set session.');
          return work(null);
        }
        const unavailable: any = new Error(
          'Financial transaction unavailable. Database transaction support is required.'
        );
        unavailable.statusCode = 503;
        unavailable.cause = error;
        throw unavailable;
      }

      if (!transactionStarted) {
        if (allowStandaloneFallback) {
          return work(null);
        }
        const unavailable: any = new Error(
          'Financial transaction unavailable. Database session could not start.'
        );
        unavailable.statusCode = 503;
        unavailable.cause = error;
        throw unavailable;
      }

      if (
        (isTransientTransactionError(error) || (retryOnDuplicateKey && error?.code === 11000)) &&
        attempt < maxRetries - 1
      ) {
        await new Promise((resolve) =>
          setTimeout(resolve, 20 * (attempt + 1) + Math.floor(Math.random() * 40))
        );
        continue;
      }

      throw error;
    } finally {
      if (session) {
        await session.endSession().catch(() => {});
      }
    }
  }

  const err: any = new Error('Financial transaction could not be completed safely.');
  err.statusCode = 409;
  throw err;
}
