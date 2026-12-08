import { addVnd, assertIntegerVnd, formatVnd } from '@motel/shared';
import { DomainError } from '../errors/domain-error';
import { calculateFlatMeterCharge } from './meter-calculator';

export type ClusterSingleOccupantMode = 'FULL' | 'HALF';

export interface Cluster702SplitInput {
  prevKitchenElectricIndex: number;
  currKitchenElectricIndex: number;
  electricUnitPriceVnd: number;
  prevSharedWaterIndex: number;
  currSharedWaterIndex: number;
  waterUnitPriceVnd: number;
  activeRoomCount: number;
  singleOccupantMode: ClusterSingleOccupantMode;
}

export interface Cluster702SplitResult {
  kitchenElectricUsage: number;
  kitchenElectricTotalVnd: number;
  sharedWaterUsage: number;
  sharedWaterTotalVnd: number;
  totalSharedVnd: number;
  /** Exact integer VND share for each active room (length = activeRoomCount) */
  roomSharesVnd: number[];
  /** Human-readable Vietnamese breakdown for invoice extraFeeNote */
  breakdownNote: string;
}

/**
 * Pure domain calculator for Cluster 702 (P702-BE & P702-TO) shared kitchen electricity
 * and shared water meters, guaranteeing exact integer VND arithmetic with zero float drift.
 */
export function calculateCluster702Split(input: Cluster702SplitInput): Cluster702SplitResult {
  assertIntegerVnd(input.electricUnitPriceVnd, 'electricUnitPriceVnd');
  assertIntegerVnd(input.waterUnitPriceVnd, 'waterUnitPriceVnd');

  if (input.electricUnitPriceVnd < 0 || input.waterUnitPriceVnd < 0) {
    throw new DomainError('INVALID_UTILITY_PRICE', 'Đơn giá điện và nước không được âm.');
  }

  if (!Number.isInteger(input.activeRoomCount) || input.activeRoomCount < 1 || input.activeRoomCount > 2) {
    throw new DomainError(
      'INVALID_CLUSTER_ROOM_COUNT',
      'Cụm 702 phải có ít nhất 1 phòng và tối đa 2 phòng đang có người thuê.'
    );
  }

  const kitchenElectric = calculateFlatMeterCharge({
    previousIndex: input.prevKitchenElectricIndex,
    currentIndex: input.currKitchenElectricIndex,
    unitTariffVnd: input.electricUnitPriceVnd,
  });

  const sharedWater = calculateFlatMeterCharge({
    previousIndex: input.prevSharedWaterIndex,
    currentIndex: input.currSharedWaterIndex,
    unitTariffVnd: input.waterUnitPriceVnd,
  });

  const totalSharedVnd = addVnd(kitchenElectric.amountVnd, sharedWater.amountVnd);

  let roomSharesVnd: number[];
  let splitLabel: string;

  if (input.activeRoomCount === 2) {
    const baseShare = Math.floor(totalSharedVnd / 2);
    const remainder = totalSharedVnd % 2;
    roomSharesVnd = [baseShare + remainder, baseShare];
    splitLabel = 'Chia đều 2 phòng cụm 702';
  } else if (input.singleOccupantMode === 'HALF') {
    roomSharesVnd = [Math.floor(totalSharedVnd / 2)];
    splitLabel = 'Tính 50% (1 phòng trống)';
  } else {
    roomSharesVnd = [totalSharedVnd];
    splitLabel = 'Tính 100% (1 phòng đang ở)';
  }

  const breakdownNote = `Điện bếp chung: ${kitchenElectric.consumption} kWh (${formatVnd(
    kitchenElectric.amountVnd
  )}), Nước chung: ${sharedWater.consumption} m³ (${formatVnd(
    sharedWater.amountVnd
  )}) — ${splitLabel}`;

  return {
    kitchenElectricUsage: kitchenElectric.consumption,
    kitchenElectricTotalVnd: kitchenElectric.amountVnd,
    sharedWaterUsage: sharedWater.consumption,
    sharedWaterTotalVnd: sharedWater.amountVnd,
    totalSharedVnd,
    roomSharesVnd,
    breakdownNote,
  };
}
