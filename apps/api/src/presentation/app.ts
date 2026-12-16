import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import type { AnalyticsRepositoryPort } from '../application/ports/analytics-ports';
import type {
  LandlordRepositoryPort,
  PasswordHasherPort,
  SessionTokenPort,
} from '../application/ports/auth-ports';
import type { BillingRepositoryPort, MeterOcrPort } from '../application/ports/billing-ports';
import type { DatabaseHealthPort } from '../application/ports/database-health-port';
import type { RoomRepositoryPort } from '../application/ports/room-tenancy-ports';
import { GetAnnualRevenueAnalyticsUseCase } from '../application/use-cases/analytics-use-cases';
import { LoginLandlordUseCase, LoginTenantUseCase } from '../application/use-cases/auth-use-cases';
import {
  GetBillingDraftUseCase,
  IssueMonthlyInvoiceUseCase,
  ListMonthlyInvoicesUseCase,
  UpdateInvoicePaymentStatusUseCase,
} from '../application/use-cases/billing-use-cases';
import { GetSystemHealthUseCase } from '../application/use-cases/get-system-health';
import {
  AssignNewTenantUseCase,
  BulkUpdateRoomPricesUseCase,
  CreateRoomUseCase,
  ListPublicOccupiedRoomsUseCase,
  ListRoomsUseCase,
  ListTenancyInvoicesUseCase,
  ManageCoTenantsUseCase,
  SeedPresetRoomsUseCase,
  UpdateRoomUseCase,
} from '../application/use-cases/room-tenancy-use-cases';
import { env } from '../infrastructure/config/env';
import { PostgresHealthAdapter } from '../infrastructure/db/client';
import { DrizzleAnalyticsRepository } from '../infrastructure/db/drizzle-analytics-repo';
import { DrizzleBillingRepository } from '../infrastructure/db/drizzle-billing-repo';
import { DrizzleLandlordRepository } from '../infrastructure/db/drizzle-landlord-repo';
import { DrizzleRoomTenancyRepository } from '../infrastructure/db/drizzle-room-tenancy-repo';
import { logger } from '../infrastructure/logger/logger';
import { PaddleOcrAdapter } from '../infrastructure/ocr/paddle-ocr-adapter';
import { HmacSessionTokenService, ScryptPasswordHasher } from '../infrastructure/security/crypto-auth';
import { createAuthMiddleware } from './middlewares/auth-middleware';
import { globalErrorHandler, notFoundHandler } from './middlewares/error-handler';
import { createAnalyticsRouter } from './routes/analytics-routes';
import { createAuthRouter } from './routes/auth-routes';
import { createBillingRouter } from './routes/billing-routes';
import { createHealthRouter } from './routes/health-routes';
import { createRoomRouter } from './routes/room-routes';
import { createTenantRouter } from './routes/tenant-routes';

export interface AppDependencies {
  dbHealthPort?: DatabaseHealthPort;
  landlordRepo?: LandlordRepositoryPort;
  roomRepo?: RoomRepositoryPort;
  billingRepo?: BillingRepositoryPort;
  analyticsRepo?: AnalyticsRepositoryPort;
  meterOcr?: MeterOcrPort;
  hasher?: PasswordHasherPort;
  tokenService?: SessionTokenPort;
}

export function createApp(deps: AppDependencies = {}): Express {
  const app = express();

  const dbHealthPort = deps.dbHealthPort ?? new PostgresHealthAdapter();
  const landlordRepo = deps.landlordRepo ?? new DrizzleLandlordRepository();
  const roomRepo = deps.roomRepo ?? new DrizzleRoomTenancyRepository();
  const billingRepo = deps.billingRepo ?? new DrizzleBillingRepository();
  const analyticsRepo = deps.analyticsRepo ?? new DrizzleAnalyticsRepository();
  const meterOcr = deps.meterOcr ?? new PaddleOcrAdapter();
  const hasher = deps.hasher ?? new ScryptPasswordHasher();
  const tokenService = deps.tokenService ?? new HmacSessionTokenService(env.AUTH_SECRET);

  const getSystemHealth = new GetSystemHealthUseCase(dbHealthPort, env.NODE_ENV);
  const loginLandlord = new LoginLandlordUseCase(landlordRepo, hasher, tokenService);
  const loginTenant = new LoginTenantUseCase(roomRepo, tokenService);
  const listPublicOccupiedRooms = new ListPublicOccupiedRoomsUseCase(roomRepo);
  const listRooms = new ListRoomsUseCase(roomRepo);
  const createRoom = new CreateRoomUseCase(roomRepo);
  const updateRoom = new UpdateRoomUseCase(roomRepo);
  const assignNewTenant = new AssignNewTenantUseCase(roomRepo);
  const seedPresetRooms = new SeedPresetRoomsUseCase(roomRepo);
  const bulkUpdateRoomPrices = new BulkUpdateRoomPricesUseCase(roomRepo);
  const manageCoTenants = new ManageCoTenantsUseCase(roomRepo);
  const listTenancyInvoices = new ListTenancyInvoicesUseCase(roomRepo);
  const getBillingDraft = new GetBillingDraftUseCase(billingRepo);
  const issueMonthlyInvoice = new IssueMonthlyInvoiceUseCase(billingRepo);
  const listMonthlyInvoices = new ListMonthlyInvoicesUseCase(billingRepo);
  const updateInvoicePaymentStatus = new UpdateInvoicePaymentStatusUseCase(billingRepo);
  const getAnnualRevenue = new GetAnnualRevenueAnalyticsUseCase(analyticsRepo);

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((item) => item.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(createAuthMiddleware(tokenService));

  if (env.NODE_ENV !== 'test') {
    app.use(pinoHttp({ logger }));
  }

  app.use('/api/v1', createHealthRouter(getSystemHealth));
  app.use(
    '/api/v1',
    createAuthRouter({ loginLandlord, loginTenant, listPublicOccupiedRooms })
  );
  app.use(
    '/api/v1',
    createRoomRouter({
      listRooms,
      createRoom,
      updateRoom,
      assignNewTenant,
      seedPresetRooms,
      bulkUpdateRoomPrices,
      manageCoTenants,
    })
  );
  app.use('/api/v1', createTenantRouter({ listTenancyInvoices, manageCoTenants }));
  app.use(
    '/api/v1',
    createBillingRouter({
      getBillingDraft,
      issueMonthlyInvoice,
      listMonthlyInvoices,
      updateInvoicePaymentStatus,
      listRooms,
      billingRepo,
      meterOcr,
    })
  );
  app.use('/api/v1', createAnalyticsRouter({ getAnnualRevenue }));

  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}
