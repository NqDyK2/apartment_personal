import { z } from 'zod';

export const DatabaseStatusSchema = z.enum(['connected', 'disconnected', 'not_configured']);
export type DatabaseStatus = z.infer<typeof DatabaseStatusSchema>;

export const HealthResponseSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  service: z.string(),
  version: z.string(),
  environment: z.string(),
  timestamp: z.string(),
  database: z.object({
    status: DatabaseStatusSchema,
    latencyMs: z.number().int().nonnegative().nullable(),
    message: z.string().optional(),
  }),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const ApiErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;
