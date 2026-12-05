import { env } from './infrastructure/config/env';
import { buildDefault7FloorBuildingPreset } from './domain/services/building-preset';
import { closePgPool } from './infrastructure/db/client';
import { DrizzleLandlordRepository } from './infrastructure/db/drizzle-landlord-repo';
import { DrizzleRoomTenancyRepository } from './infrastructure/db/drizzle-room-tenancy-repo';
import { logger } from './infrastructure/logger/logger';
import { ScryptPasswordHasher } from './infrastructure/security/crypto-auth';
import { createApp } from './presentation/app';

async function bootstrap() {
  if (env.DATABASE_URL) {
    try {
      const landlordRepo = new DrizzleLandlordRepository();
      const hasher = new ScryptPasswordHasher();
      await landlordRepo.ensureSeedAccount({
        username: env.LANDLORD_USERNAME,
        passwordHash: hasher.hash(env.LANDLORD_PASSWORD),
        displayName: env.LANDLORD_DISPLAY_NAME,
      });

      const roomRepo = new DrizzleRoomTenancyRepository();
      const existingRooms = await roomRepo.listRoomsWithActiveTenancy();
      if (existingRooms.length === 0) {
        const seeded = await roomRepo.seedPresetRoomsIfMissing(buildDefault7FloorBuildingPreset());
        logger.info({ createdCount: seeded.createdCount }, 'Auto-seeded 7-floor building preset rooms');
      }

      logger.info({ username: env.LANDLORD_USERNAME }, 'Landlord account ready');
    } catch (err) {
      logger.warn({ err }, 'Could not seed landlord/rooms on startup (run db:migrate first if tables do not exist yet)');
    }
  }

  const app = createApp();
  const server = app.listen(env.API_PORT, env.API_HOST, () => {
    logger.info(
      { host: env.API_HOST, port: env.API_PORT, env: env.NODE_ENV },
      `Motel Express API listening at http://localhost:${env.API_PORT}`
    );
  });

  async function shutdown(signal: string) {
    logger.info({ signal }, 'Graceful shutdown initiated...');
    server.close(async () => {
      await closePgPool();
      logger.info('HTTP server and PostgreSQL pool closed.');
      process.exit(0);
    });
  }

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrap();
