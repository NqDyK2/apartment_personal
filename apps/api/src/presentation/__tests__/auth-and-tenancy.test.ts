import type { AssignTenantResult, InvoiceDto, RoomDto } from '@motel/shared';
import { describe, expect, it } from 'vitest';
import { HmacSessionTokenService, ScryptPasswordHasher } from '../../infrastructure/security/crypto-auth';
import { createApp } from '../app';
import { InMemoryLandlordRepo, InMemoryRoomTenancyRepo } from './in-memory-repos';
import { invokeExpressApp } from './test-http';

async function setupTestContext() {
  const hasher = new ScryptPasswordHasher();
  const landlordRepo = new InMemoryLandlordRepo();
  await landlordRepo.ensureSeedAccount({
    username: 'admin',
    passwordHash: hasher.hash('secret123'),
    displayName: 'Chủ trọ A',
  });
  const roomRepo = new InMemoryRoomTenancyRepo();
  const tokenService = new HmacSessionTokenService('test-secret-key-min-16-chars');

  const app = createApp({
    dbHealthPort: {
      async checkConnection() {
        return { status: 'connected', latencyMs: 1 };
      },
    },
    landlordRepo,
    roomRepo,
    hasher,
    tokenService,
  });

  return { app, roomRepo };
}

describe('FEAT-001: Auth, Room Management, Bulk Pricing & Tenant Turnover', () => {
  it('AC-1 & AC-2: Landlord logs in, creates P.101, and assigns first tenant with INITIAL_MOVE_IN invoice', async () => {
    const { app } = await setupTestContext();

    const loginRes = await invokeExpressApp<{ token: string; session: { role: string } }>(app, {
      method: 'POST',
      url: '/api/v1/auth/landlord/login',
      body: { username: 'admin', password: 'secret123' },
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.session.role).toBe('LANDLORD');
    const landlordToken = loginRes.body.token;

    const createRoomRes = await invokeExpressApp<{ room: RoomDto }>(app, {
      method: 'POST',
      url: '/api/v1/rooms',
      headers: { Authorization: `Bearer ${landlordToken}` },
      body: {
        code: 'P.101',
        name: 'Phòng 101 - Tầng 1',
        baseRentVnd: 3_000_000,
        electricUnitPriceVnd: 3_500,
        waterUnitPriceVnd: 20_000,
      },
    });
    expect(createRoomRes.status).toBe(201);
    const roomId = createRoomRes.body.room.id;

    const assignRes = await invokeExpressApp<AssignTenantResult>(app, {
      method: 'POST',
      url: `/api/v1/rooms/${roomId}/assign-tenant`,
      headers: { Authorization: `Bearer ${landlordToken}` },
      body: {
        tenantName: 'Nguyễn Văn A',
        tenantPhone: '0912 345 678',
        initialElectricIndex: 120,
        initialWaterIndex: 45,
        billingMonth: '2026-12',
      },
    });

    expect(assignRes.status).toBe(200);
    expect(assignRes.body.room.status).toBe('OCCUPIED');
    expect(assignRes.body.initialInvoice.invoiceType).toBe('INITIAL_MOVE_IN');
    expect(assignRes.body.initialInvoice.commonServiceFeeVnd).toBe(300_000);
    expect(assignRes.body.initialInvoice.totalAmountVnd).toBe(3_300_000);
  });

  it('AC-3, AC-4 & AC-5: Tenant logs in with room+phone, turnover hides old invoices while preserving DB history', async () => {
    const { app, roomRepo } = await setupTestContext();

    const loginRes = await invokeExpressApp<{ token: string }>(app, {
      method: 'POST',
      url: '/api/v1/auth/landlord/login',
      body: { username: 'admin', password: 'secret123' },
    });
    const landlordToken = loginRes.body.token;

    const createRoomRes = await invokeExpressApp<{ room: RoomDto }>(app, {
      method: 'POST',
      url: '/api/v1/rooms',
      headers: { Authorization: `Bearer ${landlordToken}` },
      body: {
        code: 'P.101',
        name: 'Phòng 101',
        baseRentVnd: 3_000_000,
        electricUnitPriceVnd: 3_500,
        waterUnitPriceVnd: 20_000,
      },
    });
    const roomId = createRoomRes.body.room.id;

    const firstAssign = await invokeExpressApp<AssignTenantResult>(app, {
      method: 'POST',
      url: `/api/v1/rooms/${roomId}/assign-tenant`,
      headers: { Authorization: `Bearer ${landlordToken}` },
      body: {
        tenantName: 'Nguyễn Văn A',
        tenantPhone: '0912345678',
        initialElectricIndex: 100,
        initialWaterIndex: 40,
        billingMonth: '2026-10',
      },
    });
    const oldTenancyId = firstAssign.body.room.activeTenancy!.id;

    const tenantALogin = await invokeExpressApp<{ token: string; session: { role: string; tenancyId: number } }>(
      app,
      {
        method: 'POST',
        url: '/api/v1/auth/tenant/login',
        body: { roomId, phone: '0912 345 678' },
      }
    );
    expect(tenantALogin.status).toBe(200);
    expect(tenantALogin.body.session.tenancyId).toBe(oldTenancyId);

    const wrongLogin = await invokeExpressApp<{ error: { code: string } }>(app, {
      method: 'POST',
      url: '/api/v1/auth/tenant/login',
      body: { roomId, phone: '0999999999' },
    });
    expect(wrongLogin.status).toBe(401);
    expect(wrongLogin.body.error.code).toBe('INVALID_ROOM_CREDENTIALS');

    const secondAssign = await invokeExpressApp<AssignTenantResult>(app, {
      method: 'POST',
      url: `/api/v1/rooms/${roomId}/assign-tenant`,
      headers: { Authorization: `Bearer ${landlordToken}` },
      body: {
        tenantName: 'Trần Thị B',
        tenantPhone: '0988777666',
        initialElectricIndex: 350,
        initialWaterIndex: 80,
        billingMonth: '2026-12',
      },
    });
    expect(secondAssign.status).toBe(200);
    expect(secondAssign.body.endedPreviousTenancyId).toBe(oldTenancyId);

    const oldTenantRetry = await invokeExpressApp(app, {
      method: 'POST',
      url: '/api/v1/auth/tenant/login',
      body: { roomId, phone: '0912345678' },
    });
    expect(oldTenantRetry.status).toBe(401);

    const tenantBLogin = await invokeExpressApp<{ token: string }>(app, {
      method: 'POST',
      url: '/api/v1/auth/tenant/login',
      body: { roomId, phone: '0988777666' },
    });
    expect(tenantBLogin.status).toBe(200);

    const tenantBInvoices = await invokeExpressApp<{ invoices: InvoiceDto[] }>(app, {
      method: 'GET',
      url: '/api/v1/tenant/invoices',
      headers: { Authorization: `Bearer ${tenantBLogin.body.token}` },
    });
    expect(tenantBInvoices.status).toBe(200);
    expect(tenantBInvoices.body.invoices).toHaveLength(1);
    expect(tenantBInvoices.body.invoices[0]?.billingMonth).toBe('2026-12');
    expect(roomRepo.invoices).toHaveLength(2);
  });

  it('Seeds 7-floor preset building and supports bulk price updates (ALL, FLOOR, SELECTED)', async () => {
    const { app } = await setupTestContext();
    const loginRes = await invokeExpressApp<{ token: string }>(app, {
      method: 'POST',
      url: '/api/v1/auth/landlord/login',
      body: { username: 'admin', password: 'secret123' },
    });
    const token = loginRes.body.token;

    const firstSeed = await invokeExpressApp<{ createdCount: number; rooms: RoomDto[] }>(app, {
      method: 'POST',
      url: '/api/v1/rooms/seed-preset',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(firstSeed.status).toBe(200);
    expect(firstSeed.body.createdCount).toBe(19);

    const bulkAll = await invokeExpressApp<{ updatedCount: number; rooms: RoomDto[] }>(app, {
      method: 'PATCH',
      url: '/api/v1/rooms/bulk-prices',
      headers: { Authorization: `Bearer ${token}` },
      body: { scope: 'ALL', electricUnitPriceVnd: 4_000 },
    });
    expect(bulkAll.status).toBe(200);
    expect(bulkAll.body.updatedCount).toBe(19);
    expect(bulkAll.body.rooms.every((r) => r.electricUnitPriceVnd === 4_000)).toBe(true);
    expect(bulkAll.body.rooms.every((r) => r.baseRentVnd === 3_000_000)).toBe(true);

    const bulkFloor7 = await invokeExpressApp<{ updatedCount: number; rooms: RoomDto[] }>(app, {
      method: 'PATCH',
      url: '/api/v1/rooms/bulk-prices',
      headers: { Authorization: `Bearer ${token}` },
      body: { scope: 'FLOOR', floor: 7, baseRentVnd: 2_600_000 },
    });
    expect(bulkFloor7.status).toBe(200);
    expect(bulkFloor7.body.updatedCount).toBe(3);

    const p1Id = bulkFloor7.body.rooms.find((r) => r.code === 'P1')!.id;
    const bulkSelected = await invokeExpressApp<{ updatedCount: number; rooms: RoomDto[] }>(app, {
      method: 'PATCH',
      url: '/api/v1/rooms/bulk-prices',
      headers: { Authorization: `Bearer ${token}` },
      body: { scope: 'SELECTED', roomIds: [p1Id], waterUnitPriceVnd: 25_000 },
    });
    expect(bulkSelected.status).toBe(200);
    expect(bulkSelected.body.updatedCount).toBe(1);
    expect(bulkSelected.body.rooms.find((r) => r.id === p1Id)?.waterUnitPriceVnd).toBe(25_000);
  });
});
