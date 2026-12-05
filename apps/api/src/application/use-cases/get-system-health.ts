import type { HealthResponse } from '@motel/shared';
import type { DatabaseHealthPort } from '../ports/database-health-port';

export class GetSystemHealthUseCase {
  constructor(
    private readonly dbHealthPort: DatabaseHealthPort,
    private readonly environment: string
  ) {}

  async execute(): Promise<HealthResponse> {
    const dbResult = await this.dbHealthPort.checkConnection();
    const isHealthy = dbResult.status === 'connected';

    return {
      status: isHealthy ? 'ok' : 'degraded',
      service: '@motel/api',
      version: '0.1.0',
      environment: this.environment,
      timestamp: new Date().toISOString(),
      database: dbResult,
    };
  }
}
