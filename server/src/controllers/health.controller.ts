import { Request, Response } from 'express';
import { isDatabaseConnected, getDatabaseState } from '../config/database.js';
import { env } from '../config/env.js';

export const getLiveness = (_req: Request, res: Response): void => {
  res.status(200).json({
    success: true,
    data: {
      status: 'pass',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      environment: env.NODE_ENV,
      service: 'student-spend-tracker-backend',
      version: '1.0.0',
    },
  });
};

export const getReadiness = (_req: Request, res: Response): void => {
  const dbConnected = isDatabaseConnected();
  const dbState = getDatabaseState();

  if (!dbConnected) {
    res.status(503).json({
      success: false,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Required dependency (MongoDB) is not ready',
        details: [
          {
            field: 'database',
            issue: `Database connection state is '${dbState}'`,
          },
        ],
      },
      data: {
        status: 'fail',
        database: {
          status: dbState,
        },
        timestamp: new Date().toISOString(),
      },
    });
    return;
  }

  res.status(200).json({
    success: true,
    data: {
      status: 'pass',
      database: {
        status: 'connected',
      },
      timestamp: new Date().toISOString(),
    },
  });
};
