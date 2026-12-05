import { describe, expect, it } from 'vitest';
import { DomainError } from '../errors/domain-error';
import { calculateSimpleMonthlyBill } from '../services/billing-formula';

describe('domain/billing-formula (FEAT-002 Monthly Invoice Math)', () => {
  it('computes exact integer VND total including room rent, 300k service fee, extra fee, electricity, and water', () => {
    const result = calculateSimpleMonthlyBill({
      roomRentVnd: 3_000_000,
      commonServiceFeeVnd: 300_000,
      extraFeeVnd: 150_000,
      prevElectricIndex: 120,
      currElectricIndex: 170,
      electricUnitPriceVnd: 3_500,
      prevWaterIndex: 45,
      currWaterIndex: 50,
      waterUnitPriceVnd: 20_000,
    });

    expect(result).toEqual({
      electricUsage: 50,
      electricFeeVnd: 175_000,
      waterUsage: 5,
      waterFeeVnd: 100_000,
      totalAmountVnd: 3_725_000,
    });
  });

  it('rejects regressed electric or water meter readings', () => {
    expect(() =>
      calculateSimpleMonthlyBill({
        roomRentVnd: 3_000_000,
        commonServiceFeeVnd: 300_000,
        extraFeeVnd: 0,
        prevElectricIndex: 170,
        currElectricIndex: 160,
        electricUnitPriceVnd: 3_500,
        prevWaterIndex: 45,
        currWaterIndex: 50,
        waterUnitPriceVnd: 20_000,
      })
    ).toThrow(DomainError);
  });
});
