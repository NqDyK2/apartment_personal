import { addVnd, assertIntegerVnd } from '@motel/shared';
import { DomainError } from '../errors/domain-error';

export interface InitialMoveInInvoiceInput {
  roomId: number;
  tenancyId: number;
  billingMonth: string;
  baseRentVnd: number;
  commonServiceFeeVnd: number;
  electricUnitPriceVnd: number;
  waterUnitPriceVnd: number;
  initialElectricIndex: number;
  initialWaterIndex: number;
}

export interface NewInvoiceRecord {
  roomId: number;
  tenancyId: number;
  billingMonth: string;
  invoiceType: 'INITIAL_MOVE_IN' | 'MONTHLY_CYCLE';
  roomRentVnd: number;
  commonServiceFeeVnd: number;
  extraFeeVnd: number;
  extraFeeNote: string;
  prevElectricIndex: number;
  currElectricIndex: number;
  electricUsage: number;
  electricUnitPriceVnd: number;
  electricFeeVnd: number;
  prevWaterIndex: number;
  currWaterIndex: number;
  waterUsage: number;
  waterUnitPriceVnd: number;
  waterFeeVnd: number;
  totalAmountVnd: number;
}

export function getCurrentBillingMonth(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function buildInitialMoveInInvoice(input: InitialMoveInInvoiceInput): NewInvoiceRecord {
  assertIntegerVnd(input.baseRentVnd, 'baseRentVnd');
  assertIntegerVnd(input.commonServiceFeeVnd, 'commonServiceFeeVnd');
  assertIntegerVnd(input.electricUnitPriceVnd, 'electricUnitPriceVnd');
  assertIntegerVnd(input.waterUnitPriceVnd, 'waterUnitPriceVnd');

  if (input.baseRentVnd < 0) {
    throw new DomainError('INVALID_ROOM_RENT', 'Giá phòng cơ bản không được âm.');
  }
  if (input.commonServiceFeeVnd < 0) {
    throw new DomainError('INVALID_COMMON_SERVICE_FEE', 'Tiền dịch vụ chung không được âm.');
  }
  if (input.electricUnitPriceVnd < 0 || input.waterUnitPriceVnd < 0) {
    throw new DomainError('INVALID_UTILITY_PRICE', 'Đơn giá điện nước không được âm.');
  }
  if (!Number.isInteger(input.initialElectricIndex) || input.initialElectricIndex < 0) {
    throw new DomainError('INVALID_INITIAL_ELECTRIC_INDEX', 'Chỉ số điện bàn giao phải là số nguyên không âm.');
  }
  if (!Number.isInteger(input.initialWaterIndex) || input.initialWaterIndex < 0) {
    throw new DomainError('INVALID_INITIAL_WATER_INDEX', 'Chỉ số nước bàn giao phải là số nguyên không âm.');
  }
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.billingMonth)) {
    throw new DomainError('INVALID_BILLING_MONTH', 'Kỳ hóa đơn phải có định dạng YYYY-MM.');
  }

  return {
    roomId: input.roomId,
    tenancyId: input.tenancyId,
    billingMonth: input.billingMonth,
    invoiceType: 'INITIAL_MOVE_IN',
    roomRentVnd: input.baseRentVnd,
    commonServiceFeeVnd: input.commonServiceFeeVnd,
    extraFeeVnd: 0,
    extraFeeNote: '',
    prevElectricIndex: input.initialElectricIndex,
    currElectricIndex: input.initialElectricIndex,
    electricUsage: 0,
    electricUnitPriceVnd: input.electricUnitPriceVnd,
    electricFeeVnd: 0,
    prevWaterIndex: input.initialWaterIndex,
    currWaterIndex: input.initialWaterIndex,
    waterUsage: 0,
    waterUnitPriceVnd: input.waterUnitPriceVnd,
    waterFeeVnd: 0,
    totalAmountVnd: addVnd(input.baseRentVnd, input.commonServiceFeeVnd),
  };
}
