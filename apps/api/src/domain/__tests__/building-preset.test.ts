import { describe, expect, it } from 'vitest';
import { buildDefault7FloorBuildingPreset } from '../services/building-preset';

describe('domain/building-preset (7-Floor Motel Layout)', () => {
  it('generates floor 1 (P1), floors 2-6 (P201..P603), and floor 7 (P701, P702-BE, P702-TO)', () => {
    const rooms = buildDefault7FloorBuildingPreset();
    const codes = rooms.map((r) => r.code);

    expect(codes[0]).toBe('P1');
    expect(rooms.filter((r) => r.floor === 1)).toHaveLength(1);
    for (let f = 2; f <= 6; f += 1) {
      expect(rooms.filter((r) => r.floor === f).map((r) => r.code)).toEqual([
        `P${f}01`,
        `P${f}02`,
        `P${f}03`,
      ]);
    }

    const floor7 = rooms.filter((r) => r.floor === 7);
    expect(floor7.map((r) => r.code)).toEqual(['P701', 'P702-BE', 'P702-TO']);

    const cluster702 = floor7.filter((r) => r.utilityGroupCode === 'CLUSTER_702');
    expect(cluster702.map((r) => r.code)).toEqual(['P702-BE', 'P702-TO']);
    expect(rooms).toHaveLength(19);
  });

  it('uses exact integer VND defaults for all generated rooms', () => {
    const rooms = buildDefault7FloorBuildingPreset({
      baseRentVnd: 3_200_000,
      electricUnitPriceVnd: 3_800,
      waterUnitPriceVnd: 22_000,
    });
    for (const r of rooms) {
      expect(Number.isInteger(r.baseRentVnd)).toBe(true);
      expect(Number.isInteger(r.electricUnitPriceVnd)).toBe(true);
      expect(Number.isInteger(r.waterUnitPriceVnd)).toBe(true);
      expect(r.baseRentVnd).toBe(3_200_000);
    }
  });
});
