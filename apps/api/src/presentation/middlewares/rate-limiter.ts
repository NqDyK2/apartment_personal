import type { NextFunction, Request, Response } from 'express';

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  message: string;
  /** Skip rate limiting when true (e.g. automated test runs) */
  skip?: () => boolean;
}

interface BucketEntry {
  count: number;
  resetAt: number;
}

/**
 * Lightweight zero-dependency sliding-window rate limiter for Express routes
 * (protects login endpoints from brute-force and OCR upload endpoints from DoS).
 */
export function createRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, BucketEntry>();
  let lastPrune = Date.now();

  return (req: Request, res: Response, next: NextFunction): void => {
    if (options.skip?.()) {
      next();
      return;
    }

    const now = Date.now();
    // Periodically prune expired buckets to bound memory usage
    if (now - lastPrune > options.windowMs) {
      for (const [k, entry] of buckets.entries()) {
        if (entry.resetAt <= now) {
          buckets.delete(k);
        }
      }
      lastPrune = now;
    }

    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${options.keyPrefix}:${ip}`;
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: options.message,
        },
      });
      return;
    }

    next();
  };
}
