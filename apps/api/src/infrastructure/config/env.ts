import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

// Load root .env automatically in local development
dotenv.config({ path: path.resolve(__dirname, '../../../../../.env') });
dotenv.config();

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_HOST: z.string().default('0.0.0.0'),
  API_PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().optional(),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  AUTH_SECRET: z.string().min(16).default('motel-dev-secret-change-in-production'),
  LANDLORD_USERNAME: z.string().min(1).default('admin'),
  LANDLORD_PASSWORD: z.string().min(6).default('admin123456'),
  LANDLORD_DISPLAY_NAME: z.string().min(1).default('Chủ trọ'),
});

export type ApiEnv = z.infer<typeof EnvSchema>;

export function loadApiEnv(raw: NodeJS.ProcessEnv = process.env): ApiEnv {
  const parsed = EnvSchema.safeParse(raw);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }

  const data = parsed.data;
  if (data.NODE_ENV === 'production') {
    if (data.AUTH_SECRET === 'motel-dev-secret-change-in-production' || data.AUTH_SECRET.length < 32) {
      throw new Error(
        'Production security error: AUTH_SECRET must be a strong random string (>= 32 chars).'
      );
    }
    if (data.LANDLORD_PASSWORD === 'admin123456') {
      throw new Error(
        'Production security error: LANDLORD_PASSWORD must not use the default development password.'
      );
    }
  }

  return data;
}

export const env = loadApiEnv();
