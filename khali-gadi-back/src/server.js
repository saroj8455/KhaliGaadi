import { env } from './config/env.js';
import { connectDB, disconnectDB, prepareDatabase } from './config/db.js';
import { createApp } from './app.js';
import { logger } from './utils/logger.js';
import { ensureLocationsSeeded } from './modules/locations/locations.service.js';
import { startJobs } from './jobs/scheduler.js';
import { verifyMailTransport } from './modules/mail/mail.service.js';
import './models/index.js'; // register every model before syncing indexes

async function start() {
  try {
    await connectDB();
    await prepareDatabase();
    await ensureLocationsSeeded();
  } catch (err) {
    logger.error('Could not prepare MongoDB Atlas:', err.message);
    logger.error('Check MONGODB_URI in the root .env and that your IP is allowed in Atlas > Network Access.');
    process.exit(1);
  }

  if (env.mailConfigured) {
    verifyMailTransport()
      .then(() => logger.info('SMTP ready'))
      .catch((err) => logger.error('SMTP verify failed (emails will fail):', err.message));
  } else {
    logger.warn(`SMTP not configured: ${env.isProd ? 'OTP login will NOT work' : 'mails (and OTPs) are printed to this log'}`);
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => logger.info(`API listening on http://localhost:${env.PORT}/api/v1 (${env.NODE_ENV})`));
  const jobs = startJobs();

  const shutdown = (signal) => {
    logger.info(`${signal} received, shutting down...`);
    clearInterval(jobs);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled rejection:', reason);
  });
}

start();
