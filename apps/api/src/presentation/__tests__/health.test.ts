import { HealthResponseSchema, type ApiErrorResponse, type HealthResponse } from '@motel/shared';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { invokeExpressApp } from './test-http';

describe('GET /api/v1/health', () => {
  it('returns 200 and matches HealthResponseSchema when PostgreSQL is connected', async () => {
    const app = createApp({
      dbHealthPort: {
        async checkConnection() {
          return { status: 'connected', latencyMs: 3 };
        },
      },
    });

    const res = await invokeExpressApp<HealthResponse>(app, { url: '/api/v1/health' });
    expect(res.status).toBe(200);

    const parsed = HealthResponseSchema.safeParse(res.body);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.status).toBe('ok');
      expect(parsed.data.database.status).toBe('connected');
    }
  });

  it('returns degraded status gracefully when local PostgreSQL is offline', async () => {
    const app = createApp({
      dbHealthPort: {
        async checkConnection() {
          return {
            status: 'disconnected',
            latencyMs: null,
            message: 'connect ECONNREFUSED 127.0.0.1:5432',
          };
        },
      },
    });

    const res = await invokeExpressApp<HealthResponse>(app, { url: '/api/v1/health' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('degraded');
    expect(res.body.database.status).toBe('disconnected');
  });

  it('returns standardized 404 JSON on unknown routes', async () => {
    const app = createApp({
      dbHealthPort: {
        async checkConnection() {
          return { status: 'connected', latencyMs: 1 };
        },
      },
    });

    const res = await invokeExpressApp<ApiErrorResponse>(app, { url: '/api/v1/does-not-exist' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});
