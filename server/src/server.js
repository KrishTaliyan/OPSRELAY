import http from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase, supportsTransactions } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';

const RETRY_MS = 5000;
const SHUTDOWN_TIMEOUT_MS = 10_000;

const server = http.createServer(createApp());
let shuttingDown = false;

/**
 * The HTTP server starts before the database is ready, so the health endpoint can report the
 * outage and other endpoints answer 503 instead of refusing connections.
 */
async function connectWithRetry() {
  while (!shuttingDown) {
    try {
      await connectDatabase(env.MONGODB_URI);
      logger.info('Connected to MongoDB', { transactions: supportsTransactions() });
      return;
    } catch (error) {
      logger.error(`MongoDB connection failed; retrying in ${RETRY_MS / 1000}s`, { reason: error.message });
      await disconnectDatabase().catch(() => {});
      await delay(RETRY_MS);
    }
  }
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received, shutting down`);
  // Do not let one stuck connection block a deployment forever.
  setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
  await new Promise((resolve) => {
    server.close(resolve);
    server.closeIdleConnections();
  });
  await disconnectDatabase();
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (error) => {
  logger.error('Unhandled rejection', { reason: error?.stack ?? String(error) });
  process.exit(1);
});

mongoose.connection.on('disconnected', () => {
  if (!shuttingDown) logger.warn('MongoDB disconnected');
});

server.on('error', (error) => {
  logger.error('The HTTP server could not start', { reason: error.message });
  process.exit(1);
});

server.listen(env.PORT, () => {
  logger.info(`OpsRelay API listening on http://localhost:${env.PORT}`, { environment: env.NODE_ENV });
  connectWithRetry();
});
