import { describe, expect, it } from 'vitest';
import {
  VndAmountSchema,
  NonNegativeVndSchema,
  assertIntegerVnd,
  addVnd,
  multiplyVnd,
  formatVnd,
} from '../money';

describe('@motel/shared — VND Monetary Invariants', () => {
  it('accepts exact integers and rejects floating-point VND amounts', () => {
    expect(VndAmountSchema.safeParse(3_500_000).success).toBe(true);
    expect(VndAmountSchema.safeParse(3_500.5).success).toBe(false);
    expect(NonNegativeVndSchema.safeParse(-1000).success).toBe(false);
    expect(() => assertIntegerVnd(100.25)).toThrow(RangeError);
  });

  it('adds multiple VND amounts accurately', () => {
    // Rent 3.5M + Electricity 420k + Water 100k + Wifi 50k
    expect(addVnd(3_500_000, 420_000, 100_000, 50_000)).toBe(4_070_000);
  });

  it('applies explicit rounding modes for pro-rata calculations', () => {
    // 3,500,000 VND / 30 days * 13 days = 1,516,666.666...
    const ratio = 13 / 30;
    expect(multiplyVnd(3_500_000, ratio, 'exact_round')).toBe(1_516_667);
    expect(multiplyVnd(3_500_000, ratio, 'nearest_1000')).toBe(1_517_000);
    expect(multiplyVnd(3_500_000, ratio, 'floor_1000')).toBe(1_516_000);
    expect(multiplyVnd(3_500_000, ratio, 'ceil_1000')).toBe(1_517_000);
  });

  it('formats integer VND using Vietnamese locale conventions', () => {
    expect(formatVnd(3_500_000)).toBe('3.500.000 ₫');
  });
});
