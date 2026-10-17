import { app } from './app.js';
import { env } from './config/env.js';

const server = app.listen(env.PORT, () => {
  console.log(`🚀 Student Spend Tracker API listening on http://localhost:${env.PORT}`);
  console.log(`🔒 Environment: ${env.NODE_ENV} | Baseline Hostel Fee: ₹${env.DEFAULT_HOSTEL_FEE}`);
});

// Graceful Shutdown Handlers
const handleShutdown = (signal: string) => {
  console.log(`Received ${signal}. Gracefully terminating HTTP server...`);
  server.close(() => {
    console.log('HTTP server closed. Exiting process.');
    process.exit(0);
  });
};

process.on('SIGTERM', () => handleShutdown('SIGTERM'));
process.on('SIGINT', () => handleShutdown('SIGINT'));
