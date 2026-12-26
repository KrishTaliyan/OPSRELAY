import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';

// Fail immediately when disconnected instead of queueing operations that may never run.
mongoose.set('bufferCommands', false);
// Indexes are created explicitly after connecting (see connectDatabase).
mongoose.set('autoIndex', false);
mongoose.set('autoCreate', false);
mongoose.set('strictQuery', true);

let transactionsSupported = false;

export const supportsTransactions = () => transactionsSupported;
export const isDatabaseReady = () => mongoose.connection.readyState === 1;

export async function connectDatabase(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });

  // Transactions need a replica set or sharded cluster. MongoDB Atlas is one; a default local install is not.
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  transactionsSupported = Boolean(hello.setName) || hello.msg === 'isdbgrid';

  // Unique indexes back business rules (one email per user, one postmortem per incident),
  // so the server must not accept writes until they exist.
  await Promise.all(Object.values(mongoose.models).map((model) => model.createIndexes()));
}

export const disconnectDatabase = () => mongoose.disconnect();

/** Asks MongoDB directly rather than trusting cached connection state. */
export async function checkDatabase(timeoutMs = 2000) {
  if (!isDatabaseReady()) return false;
  let timer;
  try {
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Database ping timed out')), timeoutMs);
    });
    await Promise.race([mongoose.connection.db.admin().ping(), timeout]);
    return true;
  } catch (error) {
    logger.warn('Database health check failed', { reason: error.message });
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Runs writes that must succeed or fail together.
 *
 * - On a replica set the work runs in a MongoDB transaction.
 * - On a standalone server, which has no transactions, each write registers a compensating
 *   action through `onRollback`. If a later write fails they run in reverse order.
 *
 * The fallback cannot protect against the process dying between two writes, so production
 * should use a replica set.
 */
export async function runUnitOfWork(work) {
  if (transactionsSupported) {
    const session = await mongoose.startSession();
    try {
      return await session.withTransaction(() => work({ session, onRollback: () => {} }));
    } finally {
      await session.endSession();
    }
  }

  const compensations = [];
  try {
    return await work({ session: null, onRollback: (undo) => compensations.push(undo) });
  } catch (error) {
    for (const undo of compensations.reverse()) {
      try {
        await undo();
      } catch (undoError) {
        logger.error('Compensating write failed', { reason: undoError.message });
      }
    }
    throw error;
  }
}
