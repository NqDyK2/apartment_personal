import { describe, expect, it } from 'vitest';
import { DomainError } from '../errors/domain-error';
import { calculateFlatMeterCharge } from '../services/meter-calculator';

describe('domain/meter-calculator', () => {
  it('calculates consumption and integer VND charge when currentIndex >= previousIndex', () => {
    const result = calculateFlatMeterCharge({
      previousIndex: 1240,
      currentIndex: 1365,
      unitTariffVnd: 3500,
    });
    expect(result).toEqual({
      consumption: 125,
      amountVnd: 437_500,
    });
  });

  it('rejects regressed meter readings with METER_INDEX_REGRESSED', () => {
    expect(() =>
      calculateFlatMeterCharge({
        previousIndex: 1365,
        currentIndex: 1300,
        unitTariffVnd: 3500,
      })
    ).toThrow(DomainError);
  });
});
