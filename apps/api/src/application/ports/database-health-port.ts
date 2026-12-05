import type { DatabaseStatus } from '@motel/shared';

export interface DatabaseHealthCheckResult {
  status: DatabaseStatus;
  latencyMs: number | null;
  message?: string;
}

export interface DatabaseHealthPort {
  checkConnection(): Promise<DatabaseHealthCheckResult>;
}
