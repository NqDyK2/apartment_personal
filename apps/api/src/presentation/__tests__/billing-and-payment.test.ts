import type { BillingDraftResponse, InvoiceDto, LandlordInvoiceItem, RoomDto } from '@motel/shared';
import { describe, expect, it } from 'vitest';
import { HmacSessionTokenService, ScryptPasswordHasher } from '../../infrastructure/security/crypto-auth';
import { createApp } from '../app';
import { InMemoryLandlordRepo, InMemoryRoomTenancyRepo } from './in-memory-repos';
import { invokeExpressApp } from './test-http';

async function setupBillingContext() {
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
    billingRepo: roomRepo,
    meterOcr: {
      async scanMeterImage() {
        return { recognizedIndex: 170, rawText: '00170', confidence: 0.98, engine: 'mock-paddleocr' };
      },
    },
    hasher,
    tokenService,
  });

  const landlordLogin = await invokeExpressApp<{ token: string }>(app, {
    method: 'POST',
    url: '/api/v1/auth/landlord/login',
    body: { username: 'admin', password: 'secret123' },
  });
  const landlordToken = landlordLogin.body.token;

  const createRoom = await invokeExpressApp<{ room: RoomDto }>(app, {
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
      extraFeeVnd: 100_000,
      extraFeeNote: 'Gửi thêm 1 xe',
    },
  });
  const roomId = createRoom.body.room.id;

  await invokeExpressApp(app, {
    method: 'POST',
    url: `/api/v1/rooms/${roomId}/assign-tenant`,
    headers: { Authorization: `Bearer ${landlordToken}` },
    body: {
      tenantName: 'Lê Minh C',
      tenantPhone: '0911222333',
      initialElectricIndex: 100,
      initialWaterIndex: 20,
      billingMonth: '2026-11',
    },
  });

  const tenantLogin = await invokeExpressApp<{ token: string }>(app, {
    method: 'POST',
    url: '/api/v1/auth/tenant/login',
    body: { roomId, phone: '0911222333' },
  });

  return { app, landlordToken, tenantToken: tenantLogin.body.token, roomId };
}

describe('FEAT-002: Monthly Billing & Payment Status Sync (Landlord + Tenant)', () => {
  it('issues monthly invoice with service/extra fees, marks PAID, and reflects immediately for tenant', async () => {
    const { app, landlordToken, tenantToken, roomId } = await setupBillingContext();

    // 1. Fetch billing draft for 2026-12 (auto-suggests prev indices from 2026-11)
    const draftRes = await invokeExpressApp<{ draft: BillingDraftResponse }>(app, {
      method: 'GET',
      url: `/api/v1/billing/rooms/${roomId}/draft?month=2026-12`,
      headers: { Authorization: `Bearer ${landlordToken}` },
    });
    expect(draftRes.status).toBe(200);
    expect(draftRes.body.draft.suggestedPrevElectricIndex).toBe(100);
    expect(draftRes.body.draft.suggestedPrevWaterIndex).toBe(20);
    expect(draftRes.body.draft.commonServiceFeeVnd).toBe(300_000);
    expect(draftRes.body.draft.extraFeeVnd).toBe(100_000);

    // 2. Issue monthly invoice for 2026-12
    const issueRes = await invokeExpressApp<{ invoice: InvoiceDto }>(app, {
      method: 'POST',
      url: '/api/v1/billing/invoices',
      headers: { Authorization: `Bearer ${landlordToken}` },
      body: {
        roomId,
        billingMonth: '2026-12',
        prevElectricIndex: 100,
        currElectricIndex: 150,
        prevWaterIndex: 20,
        currWaterIndex: 25,
      },
    });
    expect(issueRes.status).toBe(200);
    const inv = issueRes.body.invoice;
    // 3,000,000 + 300,000 + 100,000 + 50*3,500 (175,000) + 5*20,000 (100,000) = 3,675,000
    expect(inv.totalAmountVnd).toBe(3_675_000);
    expect(inv.paymentStatus).toBe('UNPAID');
    expect(inv.paidAt).toBeNull();

    // 3. Tenant cannot mark invoice paid (403 FORBIDDEN)
    const forbiddenMark = await invokeExpressApp(app, {
      method: 'PATCH',
      url: `/api/v1/billing/invoices/${inv.id}/payment-status`,
      headers: { Authorization: `Bearer ${tenantToken}` },
      body: { paymentStatus: 'PAID' },
    });
    expect(forbiddenMark.status).toBe(403);

    // 4. Landlord marks invoice PAID
    const markPaidRes = await invokeExpressApp<{ invoice: InvoiceDto }>(app, {
      method: 'PATCH',
      url: `/api/v1/billing/invoices/${inv.id}/payment-status`,
      headers: { Authorization: `Bearer ${landlordToken}` },
      body: { paymentStatus: 'PAID' },
    });
    expect(markPaidRes.status).toBe(200);
    expect(markPaidRes.body.invoice.paymentStatus).toBe('PAID');
    expect(markPaidRes.body.invoice.paidAt).not.toBeNull();

    // 5. Landlord monthly invoice list shows PAID
    const listRes = await invokeExpressApp<{ invoices: LandlordInvoiceItem[] }>(app, {
      method: 'GET',
      url: '/api/v1/billing/invoices?month=2026-12',
      headers: { Authorization: `Bearer ${landlordToken}` },
    });
    expect(listRes.status).toBe(200);
    expect(listRes.body.invoices[0]?.paymentStatus).toBe('PAID');

    // 6. Tenant immediately sees PAID status on their portal
    const tenantInvRes = await invokeExpressApp<{ invoices: InvoiceDto[] }>(app, {
      method: 'GET',
      url: '/api/v1/tenant/invoices',
      headers: { Authorization: `Bearer ${tenantToken}` },
    });
    expect(tenantInvRes.status).toBe(200);
    const decInv = tenantInvRes.body.invoices.find((i) => i.billingMonth === '2026-12');
    expect(decInv?.paymentStatus).toBe('PAID');
    expect(decInv?.paidAt).not.toBeNull();
  });

  it('FRIC-003 regression: billing list only returns ACTIVE tenancy invoices after same-month turnover', async () => {
    const { app, landlordToken, roomId } = await setupBillingContext();

    // Replace tenant in 2026-12 (old tenancy becomes ENDED)
    await invokeExpressApp(app, {
      method: 'POST',
      url: `/api/v1/rooms/${roomId}/assign-tenant`,
      headers: { Authorization: `Bearer ${landlordToken}` },
      body: {
        tenantName: 'Người Thuê Mới',
        tenantPhone: '0988111222',
        initialElectricIndex: 200,
        initialWaterIndex: 30,
        billingMonth: '2026-12',
      },
    });

    const listRes = await invokeExpressApp<{ invoices: LandlordInvoiceItem[] }>(app, {
      method: 'GET',
      url: '/api/v1/billing/invoices?month=2026-12',
      headers: { Authorization: `Bearer ${landlordToken}` },
    });
    expect(listRes.status).toBe(200);
    expect(listRes.body.invoices).toHaveLength(1);
    expect(listRes.body.invoices[0]?.tenantName).toBe('Người Thuê Mới');
  });

  it('calculates Cluster 702 shared kitchen electric & water split via API', async () => {
    const { app, landlordToken } = await setupBillingContext();

    const okRes = await invokeExpressApp<{
      split: { totalSharedVnd: number; roomSharesVnd: number[]; breakdownNote: string };
    }>(app, {
      method: 'POST',
      url: '/api/v1/billing/cluster-702/calculate',
      headers: { Authorization: `Bearer ${landlordToken}` },
      body: {
        prevKitchenElectricIndex: 100,
        currKitchenElectricIndex: 140,
        electricUnitPriceVnd: 3500,
        prevSharedWaterIndex: 20,
        currSharedWaterIndex: 26,
        waterUnitPriceVnd: 20000,
        activeRoomCount: 2,
        singleOccupantMode: 'FULL',
      },
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.split.totalSharedVnd).toBe(260_000);
    expect(okRes.body.split.roomSharesVnd).toEqual([130_000, 130_000]);

    const errRes = await invokeExpressApp(app, {
      method: 'POST',
      url: '/api/v1/billing/cluster-702/calculate',
      headers: { Authorization: `Bearer ${landlordToken}` },
      body: {
        prevKitchenElectricIndex: 140,
        currKitchenElectricIndex: 120,
        electricUnitPriceVnd: 3500,
        prevSharedWaterIndex: 20,
        currSharedWaterIndex: 26,
        waterUnitPriceVnd: 20000,
        activeRoomCount: 2,
      },
    });
    expect(errRes.status).toBe(422);
  });
});
