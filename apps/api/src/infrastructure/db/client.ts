import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import type {
  DatabaseHealthCheckResult,
  DatabaseHealthPort,
} from '../../application/ports/database-health-port';
import { env } from '../config/env';
import * as schema from './schema';

let sharedPool: Pool | null = null;

export function getPgPool(): Pool | null {
  if (!env.DATABASE_URL) {
    return null;
  }
  if (!sharedPool) {
    sharedPool = new Pool({
      connectionString: env.DATABASE_URL,
      max: 10,
      connectionTimeoutMillis: 2500,
      idleTimeoutMillis: 30000,
    });
  }
  return sharedPool;
}

export function getDb() {
  const pool = getPgPool();
  if (!pool) {
    throw new Error(
      'DATABASE_URL is not configured. Copy `.env.example` to `.env` and set your local PostgreSQL URL.'
    );
  }
  return drizzle(pool, { schema });
}

export async function closePgPool(): Promise<void> {
  if (sharedPool) {
    await sharedPool.end();
    sharedPool = null;
  }
}

export class PostgresHealthAdapter implements DatabaseHealthPort {
  async checkConnection(): Promise<DatabaseHealthCheckResult> {
    const pool = getPgPool();
    if (!pool) {
      return {
        status: 'not_configured',
        latencyMs: null,
        message: 'Chưa cấu hình DATABASE_URL trong tệp .env',
      };
    }

    const start = Date.now();
    try {
      await pool.query('SELECT 1');
      return {
        status: 'connected',
        latencyMs: Date.now() - start,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown database connection error';
      return {
        status: 'disconnected',
        latencyMs: null,
        message: msg,
      };
    }
  }
}
