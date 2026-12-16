import type { AnnualRevenueAnalyticsResponse, RevenueInvoiceRow } from '@motel/shared';
import { describe, expect, it } from 'vitest';
import type { AnalyticsRepositoryPort } from '../../application/ports/analytics-ports';
import { ScryptPasswordHasher } from '../../infrastructure/security/crypto-auth';
import { createApp } from '../app';
import { InMemoryLandlordRepo, InMemoryRoomTenancyRepo } from './in-memory-repos';
import { invokeExpressApp } from './test-http';

class InMemoryAnalyticsAdapter implements AnalyticsRepositoryPort {
  constructor(private readonly rows: RevenueInvoiceRow[]) {}

  async listInvoicesForYear(year: number): Promise<RevenueInvoiceRow[]> {
    return this.rows.filter((r) => r.billingMonth.startsWith(`${year}-`));
  }

  async listAvailableBillingYears(): Promise<number[]> {
    const years = new Set(this.rows.map((r) => Number.parseInt(r.billingMonth.slice(0, 4), 10)));
    return [...years].sort((a, b) => b - a);
  }
}

async function setupAnalyticsContext(rows: RevenueInvoiceRow[]) {
  const hasher = new ScryptPasswordHasher();
  const landlordRepo = new InMemoryLandlordRepo();
  await landlordRepo.ensureSeedAccount({
    username: 'admin',
    passwordHash: await hasher.hash('Admin@123456'),
    displayName: 'Chủ Trọ Test',
  });
  const roomRepo = new InMemoryRoomTenancyRepo();
  const analyticsRepo = new InMemoryAnalyticsAdapter(rows);

  const app = createApp({
    landlordRepo,
    roomRepo,
    billingRepo: roomRepo,
    analyticsRepo,
    hasher,
  });

  const landlordLogin = await invokeExpressApp<{ token: string }>(app, {
    method: 'POST',
    url: '/api/v1/auth/landlord/login',
    body: { username: 'admin', password: 'Admin@123456' },
  });
  const landlordToken = landlordLogin.body.token;

  const roomRes = await invokeExpressApp<{ room: { id: number } }>(app, {
    method: 'POST',
    url: '/api/v1/rooms',
    headers: { Authorization: `Bearer ${landlordToken}` },
    body: {
      code: 'P301',
      name: 'Phòng 301',
      floor: 3,
      baseRentVnd: 3_000_000,
      commonServiceFeeVnd: 300_000,
      electricUnitPriceVnd: 3500,
      waterUnitPriceVnd: 20000,
    },
  });

  await invokeExpressApp(app, {
    method: 'POST',
    url: `/api/v1/rooms/${roomRes.body.room.id}/assign-tenant`,
    headers: { Authorization: `Bearer ${landlordToken}` },
    body: {
      tenantName: 'Khách Thuê Test',
      tenantPhone: '0901234567',
      initialElectricIndex: 100,
      initialWaterIndex: 10,
      billingMonth: '2026-12',
    },
  });

  const tenantLogin = await invokeExpressApp<{ token: string }>(app, {
    method: 'POST',
    url: '/api/v1/auth/tenant/login',
    body: { roomId: roomRes.body.room.id, phone: '0901234567' },
  });

  return { app, landlordToken, tenantToken: tenantLogin.body.token };
}

describe('GET /api/v1/analytics/revenue (FEAT-004)', () => {
  it('AC-1 & AC-2: returns annual & monthly revenue including ENDED tenancies for landlord', async () => {
    const { app, landlordToken } = await setupAnalyticsContext([
      {
        invoiceId: 1,
        roomId: 1,
        roomCode: 'P301',
        roomName: 'Phòng 301',
        roomFloor: 3,
        tenancyId: 1,
        tenantName: 'Khách Cũ',
        tenancyStatus: 'ENDED',
        billingMonth: '2026-06',
        invoiceType: 'MONTHLY_CYCLE',
        roomRentVnd: 3_000_000,
        commonServiceFeeVnd: 300_000,
        extraFeeVnd: 0,
        electricFeeVnd: 100_000,
        waterFeeVnd: 50_000,
        totalAmountVnd: 3_450_000,
        paymentStatus: 'PAID',
      },
      {
        invoiceId: 2,
        roomId: 1,
        roomCode: 'P301',
        roomName: 'Phòng 301',
        roomFloor: 3,
        tenancyId: 2,
        tenantName: 'Khách Mới',
        tenancyStatus: 'ACTIVE',
        billingMonth: '2026-12',
        invoiceType: 'MONTHLY_CYCLE',
        roomRentVnd: 3_200_000,
        commonServiceFeeVnd: 300_000,
        extraFeeVnd: 0,
        electricFeeVnd: 150_000,
        waterFeeVnd: 50_000,
        totalAmountVnd: 3_700_000,
        paymentStatus: 'UNPAID',
      },
    ]);

    const res = await invokeExpressApp<AnnualRevenueAnalyticsResponse>(app, {
      method: 'GET',
      url: '/api/v1/analytics/revenue?year=2026',
      headers: { Authorization: `Bearer ${landlordToken}` },
    });

    expect(res.status).toBe(200);
    expect(res.body.summary.totalExpectedVnd).toBe(7_150_000);
    expect(res.body.summary.totalCollectedVnd).toBe(3_450_000);
    expect(res.body.summary.totalUncollectedVnd).toBe(3_700_000);
    expect(res.body.months).toHaveLength(12);
    expect(res.body.months[5]?.totalCollectedVnd).toBe(3_450_000);
    expect(res.body.months[11]?.totalUncollectedVnd).toBe(3_700_000);
  });

  it('AC-4: rejects TENANT role with 403 FORBIDDEN', async () => {
    const { app, tenantToken } = await setupAnalyticsContext([]);
    const res = await invokeExpressApp(app, {
      method: 'GET',
      url: '/api/v1/analytics/revenue?year=2026',
      headers: { Authorization: `Bearer ${tenantToken}` },
    });
    expect(res.status).toBe(403);
  });
});
