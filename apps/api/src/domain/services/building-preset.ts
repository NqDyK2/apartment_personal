import { assertIntegerVnd, DEFAULT_COMMON_SERVICE_FEE_VND, type CreateRoomInput } from '@motel/shared';

export interface PresetDefaults {
  baseRentVnd?: number;
  electricUnitPriceVnd?: number;
  waterUnitPriceVnd?: number;
  commonServiceFeeVnd?: number;
}

/**
 * Generates the fixed 7-floor building room layout:
 * - Floor 1: P1 (1 room)
 * - Floors 2..6: P201..P203 through P601..P603 (3 rooms/floor)
 * - Floor 7: P701, P702-BE ("P702 bé"), P702-TO ("P702 to") where 702 cluster shares kitchen electric & water meters
 */
export function buildDefault7FloorBuildingPreset(defaults: PresetDefaults = {}): CreateRoomInput[] {
  const baseRentVnd = assertIntegerVnd(defaults.baseRentVnd ?? 3_000_000, 'baseRentVnd');
  const electricUnitPriceVnd = assertIntegerVnd(
    defaults.electricUnitPriceVnd ?? 3_500,
    'electricUnitPriceVnd'
  );
  const waterUnitPriceVnd = assertIntegerVnd(
    defaults.waterUnitPriceVnd ?? 20_000,
    'waterUnitPriceVnd'
  );
  const commonServiceFeeVnd = assertIntegerVnd(
    defaults.commonServiceFeeVnd ?? DEFAULT_COMMON_SERVICE_FEE_VND,
    'commonServiceFeeVnd'
  );

  const feeDefaults = {
    baseRentVnd,
    electricUnitPriceVnd,
    waterUnitPriceVnd,
    commonServiceFeeVnd,
    extraFeeVnd: 0,
    extraFeeNote: '',
  };

  const list: CreateRoomInput[] = [
    {
      code: 'P1',
      name: 'Phòng P1 (Tầng 1)',
      floor: 1,
      utilityGroupCode: null,
      ...feeDefaults,
    },
  ];

  for (let floor = 2; floor <= 6; floor += 1) {
    for (let unit = 1; unit <= 3; unit += 1) {
      const code = `P${floor}0${unit}`;
      list.push({
        code,
        name: `Phòng ${code}`,
        floor,
        utilityGroupCode: null,
        ...feeDefaults,
      });
    }
  }

  list.push(
    {
      code: 'P701',
      name: 'Phòng P701',
      floor: 7,
      utilityGroupCode: null,
      ...feeDefaults,
    },
    {
      code: 'P702-BE',
      name: 'Phòng P702 bé',
      floor: 7,
      utilityGroupCode: 'CLUSTER_702',
      ...feeDefaults,
    },
    {
      code: 'P702-TO',
      name: 'Phòng P702 to',
      floor: 7,
      utilityGroupCode: 'CLUSTER_702',
      ...feeDefaults,
    }
  );

  return list;
}
