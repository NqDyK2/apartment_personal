import type { CoTenantDto, InvoiceDto, RoomDto } from '@motel/shared';
import { describe, expect, it } from 'vitest';
import { HmacSessionTokenService, ScryptPasswordHasher } from '../../infrastructure/security/crypto-auth';
import { createApp } from '../app';
import { InMemoryLandlordRepo, InMemoryRoomTenancyRepo } from './in-memory-repos';
import { invokeExpressApp } from './test-http';

describe('FEAT-001 Co-Tenants: Both Landlord & Tenant can add co-tenants who can log in', () => {
  it('allows landlord & tenant to add co-tenants, lets co-tenant log in, and revokes access on turnover', async () => {
    const hasher = new ScryptPasswordHasher();
    const landlordRepo = new InMemoryLandlordRepo();
    await landlordRepo.ensureSeedAccount({
      username: 'admin',
      passwordHash: hasher.hash('secret123'),
      displayName: 'Chủ trọ',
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
      billingRepo: roomRepo,
      hasher,
      tokenService,
    });

    const landlordLogin = await invokeExpressApp<{ token: string }>(app, {
      method: 'POST',
      url: '/api/v1/auth/landlord/login',
      body: { username: 'admin', password: 'secret123' },
    });
    const landlordToken = landlordLogin.body.token;

    const createdRoom = await invokeExpressApp<{ room: RoomDto }>(app, {
      method: 'POST',
      url: '/api/v1/rooms',
      headers: { Authorization: `Bearer ${landlordToken}` },
      body: {
        code: 'P201',
        name: 'Phòng P201',
        floor: 2,
        baseRentVnd: 3_000_000,
        electricUnitPriceVnd: 3_500,
        waterUnitPriceVnd: 20_000,
        commonServiceFeeVnd: 300_000,
      },
    });
    const roomId = createdRoom.body.room.id;

    await invokeExpressApp(app, {
      method: 'POST',
      url: `/api/v1/rooms/${roomId}/assign-tenant`,
      headers: { Authorization: `Bearer ${landlordToken}` },
      body: {
        tenantName: 'Người Thuê Chính',
        tenantPhone: '0901111222',
        initialElectricIndex: 10,
        initialWaterIndex: 5,
        billingMonth: '2026-12',
      },
    });

    // 1. Landlord adds Co-Tenant 1
    const landlordAdd = await invokeExpressApp<{ coTenant: CoTenantDto }>(app, {
      method: 'POST',
      url: `/api/v1/rooms/${roomId}/co-tenants`,
      headers: { Authorization: `Bearer ${landlordToken}` },
      body: { fullName: 'Bạn Ở Cùng 1', phone: '0902 222 333' },
    });
    expect(landlordAdd.status).toBe(201);
    expect(landlordAdd.body.coTenant.phone).toBe('0902222333');

    // 2. Co-Tenant 1 logs in with roomId + their phone and views invoices
    const co1Login = await invokeExpressApp<{
      token: string;
      session: { tenantName: string; isPrimaryTenant: boolean; coTenantId: number | null };
    }>(app, {
      method: 'POST',
      url: '/api/v1/auth/tenant/login',
      body: { roomId, phone: '0902222333' },
    });
    expect(co1Login.status).toBe(200);
    expect(co1Login.body.session.tenantName).toBe('Bạn Ở Cùng 1');
    expect(co1Login.body.session.isPrimaryTenant).toBe(false);
    expect(co1Login.body.session.coTenantId).toBe(landlordAdd.body.coTenant.id);

    // Co-Tenant 1 CANNOT delete themselves (403 CANNOT_REMOVE_SELF)
    const selfDeleteAttempt = await invokeExpressApp<{ error: { code: string } }>(app, {
      method: 'DELETE',
      url: `/api/v1/tenant/co-tenants/${landlordAdd.body.coTenant.id}`,
      headers: { Authorization: `Bearer ${co1Login.body.token}` },
    });
    expect(selfDeleteAttempt.status).toBe(403);
    expect(selfDeleteAttempt.body.error.code).toBe('CANNOT_REMOVE_SELF');

    const co1Invoices = await invokeExpressApp<{ invoices: InvoiceDto[] }>(app, {
      method: 'GET',
      url: '/api/v1/tenant/invoices',
      headers: { Authorization: `Bearer ${co1Login.body.token}` },
    });
    expect(co1Invoices.status).toBe(200);
    expect(co1Invoices.body.invoices).toHaveLength(1);

    // 3. Tenant side adds Co-Tenant 2
    const tenantAdd = await invokeExpressApp<{ coTenant: CoTenantDto }>(app, {
      method: 'POST',
      url: '/api/v1/tenant/co-tenants',
      headers: { Authorization: `Bearer ${co1Login.body.token}` },
      body: { fullName: 'Bạn Ở Cùng 2', phone: '0903333444' },
    });
    expect(tenantAdd.status).toBe(201);

    // Duplicate phone is rejected (409)
    const dupAdd = await invokeExpressApp(app, {
      method: 'POST',
      url: '/api/v1/tenant/co-tenants',
      headers: { Authorization: `Bearer ${co1Login.body.token}` },
      body: { fullName: 'Trùng SĐT', phone: '0901111222' },
    });
    expect(dupAdd.status).toBe(409);

    // 4. Co-Tenant 2 can also log in
    const co2Login = await invokeExpressApp(app, {
      method: 'POST',
      url: '/api/v1/auth/tenant/login',
      body: { roomId, phone: '0903333444' },
    });
    expect(co2Login.status).toBe(200);

    // 5. Turnover revokes ALL old co-tenants' login access immediately
    await invokeExpressApp(app, {
      method: 'POST',
      url: `/api/v1/rooms/${roomId}/assign-tenant`,
      headers: { Authorization: `Bearer ${landlordToken}` },
      body: {
        tenantName: 'Khách Mới Sau Này',
        tenantPhone: '0909999888',
        initialElectricIndex: 50,
        initialWaterIndex: 15,
        billingMonth: '2026-12',
      },
    });

    const co1AfterTurnover = await invokeExpressApp(app, {
      method: 'POST',
      url: '/api/v1/auth/tenant/login',
      body: { roomId, phone: '0902222333' },
    });
    expect(co1AfterTurnover.status).toBe(401);
  });
});
