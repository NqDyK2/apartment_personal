import { z } from 'zod';

/**
 * Golden Invariant: All VND monetary values MUST be exact safe integers.
 */
export const VndAmountSchema = z
  .number({ invalid_type_error: 'Số tiền VND phải là kiểu số.' })
  .int('Số tiền VND phải là số nguyên (không dùng số thập phân).')
  .safe('Số tiền VND vượt ngưỡng an toàn của số nguyên.');

export const NonNegativeVndSchema = VndAmountSchema.min(0, 'Số tiền VND không được âm.');

export function assertIntegerVnd(amount: number, label = 'VND amount'): number {
  if (!Number.isSafeInteger(amount)) {
    throw new RangeError(`${label} must be an exact safe integer, received: ${amount}`);
  }
  return amount;
}

export function addVnd(...amounts: number[]): number {
  let sum = 0;
  for (const value of amounts) {
    assertIntegerVnd(value, 'addVnd operand');
    sum += value;
    if (!Number.isSafeInteger(sum)) {
      throw new RangeError('VND addition overflowed Number.MAX_SAFE_INTEGER');
    }
  }
  return sum;
}

export type VndRoundingMode = 'exact_round' | 'nearest_1000' | 'floor_1000' | 'ceil_1000';

/**
 * Multiplies an integer VND unit price by a quantity (e.g., pro-rata ratio or utility usage)
 * with an explicit deterministic rounding mode.
 */
export function multiplyVnd(
  unitPriceVnd: number,
  quantity: number,
  rounding: VndRoundingMode = 'exact_round'
): number {
  assertIntegerVnd(unitPriceVnd, 'unitPriceVnd');
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new RangeError(`Quantity must be a non-negative finite number, received: ${quantity}`);
  }

  const raw = unitPriceVnd * quantity;
  let result: number;

  switch (rounding) {
    case 'exact_round':
      result = Math.round(raw);
      break;
    case 'nearest_1000':
      result = Math.round(raw / 1000) * 1000;
      break;
    case 'floor_1000':
      result = Math.floor(raw / 1000) * 1000;
      break;
    case 'ceil_1000':
      result = Math.ceil(raw / 1000) * 1000;
      break;
  }

  return assertIntegerVnd(result, 'multiplyVnd result');
}

export function formatVnd(amount: number): string {
  assertIntegerVnd(amount, 'formatVnd amount');
  return `${new Intl.NumberFormat('vi-VN').format(amount)} ₫`;
}
