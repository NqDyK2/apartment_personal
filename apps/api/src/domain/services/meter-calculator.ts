import { multiplyVnd } from '@motel/shared';
import { DomainError } from '../errors/domain-error';

export interface MeterSnapshotInput {
  previousIndex: number;
  currentIndex: number;
  unitTariffVnd: number;
}

export interface MeterChargeResult {
  consumption: number;
  amountVnd: number;
}

/**
 * Pure domain invariant helper: verifies monotonic meter readings and computes integer VND charge.
 */
export function calculateFlatMeterCharge(input: MeterSnapshotInput): MeterChargeResult {
  const { previousIndex, currentIndex, unitTariffVnd } = input;

  if (!Number.isInteger(previousIndex) || previousIndex < 0) {
    throw new DomainError('INVALID_PREVIOUS_METER_INDEX', 'Chỉ số đồng hồ kỳ trước phải là số nguyên không âm.');
  }
  if (!Number.isInteger(currentIndex) || currentIndex < 0) {
    throw new DomainError('INVALID_CURRENT_METER_INDEX', 'Chỉ số đồng hồ kỳ này phải là số nguyên không âm.');
  }
  if (currentIndex < previousIndex) {
    throw new DomainError(
      'METER_INDEX_REGRESSED',
      `Chỉ số mới (${currentIndex}) nhỏ hơn chỉ số cũ (${previousIndex}). Nếu thay đồng hồ mới, hãy dùng nghiệp vụ METER_RESET.`
    );
  }

  const consumption = currentIndex - previousIndex;
  const amountVnd = multiplyVnd(unitTariffVnd, consumption, 'exact_round');

  return { consumption, amountVnd };
}
