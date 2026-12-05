import { addVnd, assertIntegerVnd } from '@motel/shared';
import { DomainError } from '../errors/domain-error';
import { calculateFlatMeterCharge } from './meter-calculator';

export interface MonthlyBillingCalculationInput {
  roomRentVnd: number;
  commonServiceFeeVnd: number;
  extraFeeVnd: number;
  prevElectricIndex: number;
  currElectricIndex: number;
  electricUnitPriceVnd: number;
  prevWaterIndex: number;
  currWaterIndex: number;
  waterUnitPriceVnd: number;
}

export interface MonthlyBillingCalculationResult {
  electricUsage: number;
  electricFeeVnd: number;
  waterUsage: number;
  waterFeeVnd: number;
  totalAmountVnd: number;
}

/**
 * Pure domain formula for monthly motel billing (Stage 1 simple formula):
 * Total = RoomRent + CommonServiceFee + ExtraFee + ElectricUsage * ElectricPrice + WaterUsage * WaterPrice
 */
export function calculateSimpleMonthlyBill(
  input: MonthlyBillingCalculationInput
): MonthlyBillingCalculationResult {
  assertIntegerVnd(input.roomRentVnd, 'roomRentVnd');
  assertIntegerVnd(input.commonServiceFeeVnd, 'commonServiceFeeVnd');
  assertIntegerVnd(input.extraFeeVnd, 'extraFeeVnd');
  assertIntegerVnd(input.electricUnitPriceVnd, 'electricUnitPriceVnd');
  assertIntegerVnd(input.waterUnitPriceVnd, 'waterUnitPriceVnd');

  if (input.roomRentVnd < 0 || input.commonServiceFeeVnd < 0 || input.extraFeeVnd < 0) {
    throw new DomainError('INVALID_FEE_AMOUNT', 'Các khoản tiền phòng, dịch vụ chung và phụ thu không được âm.');
  }
  if (input.electricUnitPriceVnd < 0 || input.waterUnitPriceVnd < 0) {
    throw new DomainError('INVALID_UTILITY_PRICE', 'Đơn giá điện và nước không được âm.');
  }

  const electric = calculateFlatMeterCharge({
    previousIndex: input.prevElectricIndex,
    currentIndex: input.currElectricIndex,
    unitTariffVnd: input.electricUnitPriceVnd,
  });

  const water = calculateFlatMeterCharge({
    previousIndex: input.prevWaterIndex,
    currentIndex: input.currWaterIndex,
    unitTariffVnd: input.waterUnitPriceVnd,
  });

  const totalAmountVnd = addVnd(
    input.roomRentVnd,
    input.commonServiceFeeVnd,
    input.extraFeeVnd,
    electric.amountVnd,
    water.amountVnd
  );

  return {
    electricUsage: electric.consumption,
    electricFeeVnd: electric.amountVnd,
    waterUsage: water.consumption,
    waterFeeVnd: water.amountVnd,
    totalAmountVnd,
  };
}
