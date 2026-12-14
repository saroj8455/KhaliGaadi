import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

mongoose.set('strictQuery', true);
// NoSQL-injection defence: express-mongo-sanitize strips $/. keys from input, and every input is
// parsed by zod into primitives before it reaches a query (no raw req.body/query objects in filters).

export async function connectDB() {
  mongoose.connection.on('connected', () => logger.info(`MongoDB connected (db: ${env.MONGODB_DB_NAME})`));
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));
  mongoose.connection.on('error', (err) => logger.error('MongoDB error:', err.message));

  await mongoose.connect(env.MONGODB_URI, {
    dbName: env.MONGODB_DB_NAME,
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 10,
    autoIndex: false, // indexes are synced explicitly in prepareDatabase()
  });
}

/** One-off migrations + index sync. Safe to run on every start. */
export async function prepareDatabase() {
  // Phase 0 stored mixed vehicle+trip docs in `vehicles` (field `vehicleNumber`). Remove them.
  const legacy = await mongoose.connection.db
    .collection('vehicles')
    .deleteMany({ vehicleNumber: { $exists: true } });
  if (legacy.deletedCount) logger.info(`Removed ${legacy.deletedCount} legacy Phase-0 vehicle docs`);

  for (const model of Object.values(mongoose.models)) {
    await model.syncIndexes();
  }
}

export async function disconnectDB() {
  await mongoose.connection.close();
}

export function dbState() {
  return ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState] ?? 'unknown';
}
