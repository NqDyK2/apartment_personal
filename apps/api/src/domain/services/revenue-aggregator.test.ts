import { describe, expect, it } from 'vitest';
import type { RevenueInvoiceRow } from '@motel/shared';
import { aggregateAnnualRevenue } from './revenue-aggregator';

function makeRow(overrides: Partial<RevenueInvoiceRow>): RevenueInvoiceRow {
  return {
    invoiceId: 1,
    roomId: 1,
    roomCode: 'P301',
    roomName: 'Phòng 301',
    roomFloor: 3,
    tenancyId: 1,
    tenantName: 'Nguyễn Văn A',
    tenancyStatus: 'ACTIVE',
    billingMonth: '2026-12',
    invoiceType: 'MONTHLY_CYCLE',
    roomRentVnd: 3_000_000,
    commonServiceFeeVnd: 300_000,
    extraFeeVnd: 0,
    electricFeeVnd: 150_000,
    waterFeeVnd: 50_000,
    totalAmountVnd: 3_500_000,
    paymentStatus: 'PAID',
    ...overrides,
  };
}

describe('aggregateAnnualRevenue', () => {
  it('AC-1: sums monthly expected, collected, and uncollected VND accurately across rooms', () => {
    const result = aggregateAnnualRevenue(
      2026,
      [
        makeRow({
          invoiceId: 1,
          roomCode: 'P301',
          billingMonth: '2026-12',
          totalAmountVnd: 3_500_000,
          paymentStatus: 'PAID',
        }),
        makeRow({
          invoiceId: 2,
          roomId: 2,
          roomCode: 'P302',
          tenancyId: 2,
          billingMonth: '2026-12',
          roomRentVnd: 2_500_000,
          commonServiceFeeVnd: 200_000,
          electricFeeVnd: 70_000,
          waterFeeVnd: 30_000,
          totalAmountVnd: 2_800_000,
          paymentStatus: 'UNPAID',
        }),
      ],
      [2026, 2025]
    );

    const dec = result.months[11]!;
    expect(dec.billingMonth).toBe('2026-12');
    expect(dec.totalExpectedVnd).toBe(6_300_000);
    expect(dec.totalCollectedVnd).toBe(3_500_000);
    expect(dec.totalUncollectedVnd).toBe(2_800_000);
    expect(dec.invoiceCount).toBe(2);
    expect(dec.paidCount).toBe(1);
    expect(dec.unpaidCount).toBe(1);
    expect(result.summary.totalExpectedVnd).toBe(6_300_000);
  });

  it('AC-2: preserves historical revenue from ENDED tenancies after mid-year tenant turnover', () => {
    const rows: RevenueInvoiceRow[] = [];
    for (let m = 1; m <= 6; m++) {
      rows.push(
        makeRow({
          invoiceId: m,
          tenancyId: 10,
          tenantName: 'Khách Cũ A',
          tenancyStatus: 'ENDED',
          billingMonth: `2026-${String(m).padStart(2, '0')}`,
          roomRentVnd: 2_700_000,
          commonServiceFeeVnd: 300_000,
          electricFeeVnd: 0,
          waterFeeVnd: 0,
          totalAmountVnd: 3_000_000,
          paymentStatus: 'PAID',
        })
      );
    }
    for (let m = 7; m <= 12; m++) {
      rows.push(
        makeRow({
          invoiceId: m,
          tenancyId: 11,
          tenantName: 'Khách Mới B',
          tenancyStatus: 'ACTIVE',
          billingMonth: `2026-${String(m).padStart(2, '0')}`,
          roomRentVnd: 2_900_000,
          commonServiceFeeVnd: 300_000,
          electricFeeVnd: 0,
          waterFeeVnd: 0,
          totalAmountVnd: 3_200_000,
          paymentStatus: 'PAID',
        })
      );
    }

    const result = aggregateAnnualRevenue(2026, rows, [2026]);
    expect(result.summary.totalExpectedVnd).toBe(37_200_000);
    expect(result.summary.totalCollectedVnd).toBe(37_200_000);
    expect(result.summary.collectionRatePct).toBe(100);
    expect(result.invoices).toHaveLength(12);
  });

  it('AC-3: returns 12 zeroed months and 0% collection rate for an empty year without NaN', () => {
    const result = aggregateAnnualRevenue(2024, [], [2026]);
    expect(result.year).toBe(2024);
    expect(result.availableYears).toEqual([2026, 2024]);
    expect(result.months).toHaveLength(12);
    expect(result.summary.totalExpectedVnd).toBe(0);
    expect(result.summary.collectionRatePct).toBe(0);
    expect(result.months.every((m) => m.totalExpectedVnd === 0 && m.invoiceCount === 0)).toBe(true);
  });
});
