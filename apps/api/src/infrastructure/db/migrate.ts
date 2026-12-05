import path from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { closePgPool, getDb } from './client';
import { logger } from '../logger/logger';

async function runMigrations() {
  const db = getDb();
  const migrationsFolder = path.resolve(__dirname, '../../../drizzle');
  logger.info({ migrationsFolder }, 'Applying PostgreSQL migrations...');
  await migrate(db, { migrationsFolder });
  logger.info('PostgreSQL migrations applied successfully.');
  await closePgPool();
}

runMigrations().catch(async (err) => {
  logger.error({ err }, 'Failed to apply PostgreSQL migrations');
  await closePgPool();
  process.exit(1);
});
