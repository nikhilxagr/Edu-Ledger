import { Server } from 'node:http';
import { app } from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { createSocketServer } from './socket.js';
import { logger } from './utils/logger.js';
import { ensureSuperAdminProvisioned } from './scripts/seedSuperAdmin.js';
import { ensurePersonalHostelDefaults } from './services/personalBootstrap.service.js';

let server: Server | null = null;
let io: ReturnType<typeof createSocketServer> | null = null;
let isShuttingDown = false;

export const startServer = async (): Promise<Server> => {
  if (env.NODE_ENV === 'production') {
    if (
      env.JWT_SECRET.startsWith('student-spend-tracker-dev-') ||
      env.COOKIE_SECRET.startsWith('cookie-secret-signing-key-dev-')
    ) {
      logger.error('Fatal: Production JWT_SECRET and COOKIE_SECRET must be set explicitly.');
      process.exit(1);
    }
  }

  logger.info('Starting Edu Ledger Backend...', {
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    clientOrigin: env.CLIENT_ORIGIN,
  });

  // Attempt Database Connection
  try {
    await connectDatabase(env.MONGODB_URI);
    await ensureSuperAdminProvisioned('server_startup').catch((seedErr: any) => {
      logger.warn('Automatic Super Admin bootstrap skipped or failed', {
        error: seedErr.message,
      });
    });
    await ensurePersonalHostelDefaults().catch((bootstrapErr: any) => {
      logger.warn('Personal hostel defaults bootstrap skipped or failed', {
        error: bootstrapErr.message,
      });
    });
  } catch (error: any) {
    logger.error('Failed to connect to MongoDB during startup', {
      error: error.message,
      environment: env.NODE_ENV,
    });

    if (env.NODE_ENV === 'production') {
      logger.error('Fatal: Cannot start production server without an active database connection.');
      process.exit(1);
    } else {
      logger.warn(
        '⚠️ Development mode: Server starting with disconnected database. Readiness checks (/api/health/ready) will return 503 until MongoDB is accessible.'
      );
    }
  }

  // Start HTTP Listener
  server = app.listen(env.PORT, () => {
    logger.info(`Edu Ledger API listening on http://localhost:${env.PORT}`);
    logger.info(`Health: http://localhost:${env.PORT}/api/health`);
    logger.info(`Readiness: http://localhost:${env.PORT}/api/health/ready`);
  });

  io = createSocketServer(server);
  return server;
};

// Graceful Shutdown Handler
export const gracefulShutdown = async (signal: string): Promise<void> => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info(`Received ${signal}. Starting graceful shutdown...`);

  // Stop accepting new HTTP requests
  if (server) {
    if (io) {
      io.disconnectSockets(true);
      io.close();
    }
    server.close(async () => {
      logger.info('HTTP server closed successfully.');
      try {
        await disconnectDatabase();
        logger.info('Cleanup complete. Process exiting gracefully.');
        process.exit(0);
      } catch (err: any) {
        logger.error('Error disconnecting database during shutdown', { error: err.message });
        process.exit(1);
      }
    });

    // Force exit if graceful shutdown takes longer than 10 seconds
    setTimeout(() => {
      logger.error('Graceful shutdown timed out. Forcing process termination.');
      process.exit(1);
    }, 10000).unref();
  } else {
    await disconnectDatabase();
    process.exit(0);
  }
};

// Register Process Signal Handlers
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('unhandledRejection', (reason: any) => {
  logger.error('Unhandled Promise Rejection', {
    reason: reason?.message || String(reason),
    stack: reason?.stack,
  });
});

process.on('uncaughtException', (error: Error) => {
  logger.error('Uncaught Exception thrown', {
    error: error.message,
    stack: error.stack,
  });
  gracefulShutdown('uncaughtException');
});

// Auto-start server only when executed directly (not when imported in tests)
if (process.env.NODE_ENV !== 'test') {
  startServer().catch((err) => {
    logger.error('Fatal error during startup', { error: err.message });
    process.exit(1);
  });
}
