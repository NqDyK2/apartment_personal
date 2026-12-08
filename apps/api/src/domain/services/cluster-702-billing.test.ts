import { describe, expect, it } from 'vitest';
import { calculateCluster702Split } from './cluster-702-billing';

describe('calculateCluster702Split', () => {
  it('splits shared kitchen electric and water fees evenly between 2 active rooms', () => {
    const result = calculateCluster702Split({
      prevKitchenElectricIndex: 100,
      currKitchenElectricIndex: 140,
      electricUnitPriceVnd: 3500,
      prevSharedWaterIndex: 20,
      currSharedWaterIndex: 26,
      waterUnitPriceVnd: 20000,
      activeRoomCount: 2,
      singleOccupantMode: 'FULL',
    });

    // Kitchen electric: 40 * 3500 = 140,000 -> 70,000 each
    // Shared water: 6 * 20,000 = 120,000 -> 60,000 each
    // Total shared: 260,000 -> 130,000 each
    expect(result.kitchenElectricUsage).toBe(40);
    expect(result.kitchenElectricTotalVnd).toBe(140_000);
    expect(result.sharedWaterUsage).toBe(6);
    expect(result.sharedWaterTotalVnd).toBe(120_000);
    expect(result.totalSharedVnd).toBe(260_000);
    expect(result.roomSharesVnd).toEqual([130_000, 130_000]);
  });

  it('preserves exact integer VND sum when total shared amount is odd', () => {
    const result = calculateCluster702Split({
      prevKitchenElectricIndex: 10,
      currKitchenElectricIndex: 11,
      electricUnitPriceVnd: 3501,
      prevSharedWaterIndex: 5,
      currSharedWaterIndex: 5,
      waterUnitPriceVnd: 20000,
      activeRoomCount: 2,
      singleOccupantMode: 'FULL',
    });

    expect(result.totalSharedVnd).toBe(3501);
    expect(result.roomSharesVnd).toEqual([1751, 1750]);
    expect(result.roomSharesVnd[0]! + result.roomSharesVnd[1]!).toBe(3501);
  });

  it('charges 100% or 50% when only 1 room in Cluster 702 is active', () => {
    const full = calculateCluster702Split({
      prevKitchenElectricIndex: 100,
      currKitchenElectricIndex: 120,
      electricUnitPriceVnd: 3500,
      prevSharedWaterIndex: 10,
      currSharedWaterIndex: 12,
      waterUnitPriceVnd: 20000,
      activeRoomCount: 1,
      singleOccupantMode: 'FULL',
    });
    expect(full.totalSharedVnd).toBe(110_000);
    expect(full.roomSharesVnd).toEqual([110_000]);

    const half = calculateCluster702Split({
      prevKitchenElectricIndex: 100,
      currKitchenElectricIndex: 120,
      electricUnitPriceVnd: 3500,
      prevSharedWaterIndex: 10,
      currSharedWaterIndex: 12,
      waterUnitPriceVnd: 20000,
      activeRoomCount: 1,
      singleOccupantMode: 'HALF',
    });
    expect(half.roomSharesVnd).toEqual([55_000]);
  });

  it('throws METER_INDEX_REGRESSED if kitchen electric or shared water regresses', () => {
    expect(() =>
      calculateCluster702Split({
        prevKitchenElectricIndex: 140,
        currKitchenElectricIndex: 130,
        electricUnitPriceVnd: 3500,
        prevSharedWaterIndex: 20,
        currSharedWaterIndex: 25,
        waterUnitPriceVnd: 20000,
        activeRoomCount: 2,
        singleOccupantMode: 'FULL',
      })
    ).toThrow(/nhỏ hơn chỉ số cũ/i);
  });
});
