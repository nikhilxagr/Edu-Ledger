import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

// Resolve MongoDB Atlas SRV records reliably on local Windows dev networks; preserve native VPC DNS in cloud production
if (env.MONGODB_URI.startsWith('mongodb+srv://') && env.NODE_ENV !== 'production' && !process.env.RENDER) {
  try {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  } catch {
    // Ignore in environments where setting DNS servers is restricted
  }
}

let isConnecting = false;

export const connectDatabase = async (uri: string = env.MONGODB_URI): Promise<typeof mongoose> => {
  if (mongoose.connection.readyState === 1) {
    logger.debug('Reusing active MongoDB connection');
    return mongoose;
  }

  if (isConnecting) {
    logger.debug('MongoDB connection is already in progress');
    return mongoose;
  }

  try {
    isConnecting = true;
    logger.info('Initiating secure MongoDB connection...', {
      environment: env.NODE_ENV,
    });

    const conn = await mongoose.connect(uri, {
      dbName: 'student_spend_tracker',
      autoIndex: env.NODE_ENV !== 'production',
      serverSelectionTimeoutMS: 15000,
    });

    isConnecting = false;
    logger.info('MongoDB connection established successfully', {
      host: conn.connection.host,
      name: conn.connection.name,
      readyState: conn.connection.readyState,
    });

    return conn;
  } catch (error: any) {
    isConnecting = false;
    const serverErrors =
      error?.reason?.servers instanceof Map
        ? Array.from((error.reason.servers as Map<string, any>).entries()).map(([host, desc]) => ({
            host,
            error: desc?.error?.message || null,
          }))
        : undefined;
    logger.error('Failed to establish MongoDB connection', {
      message: error.message,
      reasonType: error?.reason?.type,
      serverErrors,
    });
    throw error;
  }
};

export const disconnectDatabase = async (): Promise<void> => {
  if (mongoose.connection.readyState !== 0) {
    logger.info('Closing MongoDB connection...');
    await mongoose.disconnect();
    logger.info('MongoDB connection closed cleanly');
  }
};

export const isDatabaseConnected = (): boolean => {
  return mongoose.connection.readyState === 1;
};

export const getDatabaseState = (): string => {
  switch (mongoose.connection.readyState) {
    case 0:
      return 'disconnected';
    case 1:
      return 'connected';
    case 2:
      return 'connecting';
    case 3:
      return 'disconnecting';
    default:
      return 'uninitialized';
  }
};

// Mongoose Connection Event Observers
mongoose.connection.on('disconnected', () => {
  logger.warn('MongoDB connection lost (disconnected event)');
});

mongoose.connection.on('error', (err) => {
  logger.error('MongoDB connection error encountered', { error: err.message });
});
