import { describe, expect, it } from 'vitest';
import { DomainError } from '../errors/domain-error';
import { buildInitialMoveInInvoice, getCurrentBillingMonth } from '../services/tenancy-turnover';

describe('domain/tenancy-turnover (FEAT-001 Rule 3 & 4)', () => {
  it('creates an INITIAL_MOVE_IN invoice containing baseRoomRentVnd + commonServiceFeeVnd with zero utility usage', () => {
    const invoice = buildInitialMoveInInvoice({
      roomId: 1,
      tenancyId: 10,
      billingMonth: '2026-12',
      baseRentVnd: 3_000_000,
      commonServiceFeeVnd: 300_000,
      electricUnitPriceVnd: 3_500,
      waterUnitPriceVnd: 20_000,
      initialElectricIndex: 350,
      initialWaterIndex: 80,
    });

    expect(invoice).toEqual({
      roomId: 1,
      tenancyId: 10,
      billingMonth: '2026-12',
      invoiceType: 'INITIAL_MOVE_IN',
      roomRentVnd: 3_000_000,
      commonServiceFeeVnd: 300_000,
      extraFeeVnd: 0,
      extraFeeNote: '',
      prevElectricIndex: 350,
      currElectricIndex: 350,
      electricUsage: 0,
      electricUnitPriceVnd: 3_500,
      electricFeeVnd: 0,
      prevWaterIndex: 80,
      currWaterIndex: 80,
      waterUsage: 0,
      waterUnitPriceVnd: 20_000,
      waterFeeVnd: 0,
      totalAmountVnd: 3_300_000,
    });
  });

  it('rejects negative baseRentVnd or negative initial meter indices', () => {
    expect(() =>
      buildInitialMoveInInvoice({
        roomId: 1,
        tenancyId: 10,
        billingMonth: '2026-12',
        baseRentVnd: -100,
        commonServiceFeeVnd: 300_000,
        electricUnitPriceVnd: 3_500,
        waterUnitPriceVnd: 20_000,
        initialElectricIndex: 0,
        initialWaterIndex: 0,
      })
    ).toThrow(DomainError);

    expect(() =>
      buildInitialMoveInInvoice({
        roomId: 1,
        tenancyId: 10,
        billingMonth: '2026-12',
        baseRentVnd: 3_000_000,
        commonServiceFeeVnd: 300_000,
        electricUnitPriceVnd: 3_500,
        waterUnitPriceVnd: 20_000,
        initialElectricIndex: -1,
        initialWaterIndex: 0,
      })
    ).toThrow(DomainError);
  });

  it('formats current billing month as YYYY-MM', () => {
    expect(getCurrentBillingMonth(new Date('2026-12-04T10:00:00Z'))).toBe('2026-12');
    expect(getCurrentBillingMonth(new Date('2027-01-15T10:00:00Z'))).toBe('2027-01');
  });
});
