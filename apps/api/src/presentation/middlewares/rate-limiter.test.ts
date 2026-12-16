import express from 'express';
import { describe, expect, it } from 'vitest';
import { invokeExpressApp } from '../__tests__/test-http';
import { createRateLimiter } from './rate-limiter';

describe('createRateLimiter', () => {
  it('allows requests up to maxRequests and blocks excess requests with 429', async () => {
    const app = express();
    app.post(
      '/login',
      createRateLimiter({
        windowMs: 60_000,
        maxRequests: 2,
        keyPrefix: 'test-login',
        message: 'Quá nhiều lần thử.',
      }),
      (_req, res) => {
        res.status(200).json({ ok: true });
      }
    );

    const r1 = await invokeExpressApp(app, { method: 'POST', url: '/login' });
    const r2 = await invokeExpressApp(app, { method: 'POST', url: '/login' });
    const r3 = await invokeExpressApp<{ error: { code: string } }>(app, {
      method: 'POST',
      url: '/login',
    });

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
    expect(r3.body.error.code).toBe('RATE_LIMITED');
  });
});
