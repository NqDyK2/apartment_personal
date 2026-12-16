import {
  addVnd,
  assertIntegerVnd,
  type AnnualRevenueAnalyticsResponse,
  type MonthlyRevenueSummary,
  type RevenueBreakdown,
  type RevenueInvoiceRow,
} from '@motel/shared';

function createEmptyBreakdown(): RevenueBreakdown {
  return {
    roomRentVnd: 0,
    commonServiceFeeVnd: 0,
    extraFeeVnd: 0,
    electricFeeVnd: 0,
    waterFeeVnd: 0,
    totalExpectedVnd: 0,
    totalCollectedVnd: 0,
    totalUncollectedVnd: 0,
    invoiceCount: 0,
    paidCount: 0,
    unpaidCount: 0,
    collectionRatePct: 0,
  };
}

function accumulateRow(target: RevenueBreakdown, row: RevenueInvoiceRow): void {
  assertIntegerVnd(row.roomRentVnd, 'roomRentVnd');
  assertIntegerVnd(row.commonServiceFeeVnd, 'commonServiceFeeVnd');
  assertIntegerVnd(row.extraFeeVnd, 'extraFeeVnd');
  assertIntegerVnd(row.electricFeeVnd, 'electricFeeVnd');
  assertIntegerVnd(row.waterFeeVnd, 'waterFeeVnd');
  assertIntegerVnd(row.totalAmountVnd, 'totalAmountVnd');

  target.roomRentVnd = addVnd(target.roomRentVnd, row.roomRentVnd);
  target.commonServiceFeeVnd = addVnd(target.commonServiceFeeVnd, row.commonServiceFeeVnd);
  target.extraFeeVnd = addVnd(target.extraFeeVnd, row.extraFeeVnd);
  target.electricFeeVnd = addVnd(target.electricFeeVnd, row.electricFeeVnd);
  target.waterFeeVnd = addVnd(target.waterFeeVnd, row.waterFeeVnd);
  target.totalExpectedVnd = addVnd(target.totalExpectedVnd, row.totalAmountVnd);
  target.invoiceCount += 1;

  if (row.paymentStatus === 'PAID') {
    target.totalCollectedVnd = addVnd(target.totalCollectedVnd, row.totalAmountVnd);
    target.paidCount += 1;
  } else {
    target.totalUncollectedVnd = addVnd(target.totalUncollectedVnd, row.totalAmountVnd);
    target.unpaidCount += 1;
  }
}

function finalizeRate(target: RevenueBreakdown): void {
  target.collectionRatePct =
    target.totalExpectedVnd > 0
      ? Math.round((target.totalCollectedVnd / target.totalExpectedVnd) * 100)
      : 0;
}

/**
 * Pure domain revenue aggregator for Landlord Annual & Monthly Analytics (FEAT-004).
 * Includes both ACTIVE and ENDED tenancies to guarantee historical completeness.
 */
export function aggregateAnnualRevenue(
  year: number,
  rows: RevenueInvoiceRow[],
  availableYears: number[]
): AnnualRevenueAnalyticsResponse {
  const yearPrefix = `${year}-`;
  const months: MonthlyRevenueSummary[] = Array.from({ length: 12 }, (_, idx) => {
    const monthNum = idx + 1;
    return {
      month: monthNum,
      billingMonth: `${year}-${String(monthNum).padStart(2, '0')}`,
      ...createEmptyBreakdown(),
    };
  });

  const summary = createEmptyBreakdown();
  const filteredRows: RevenueInvoiceRow[] = [];

  for (const row of rows) {
    if (!row.billingMonth.startsWith(yearPrefix)) continue;
    const monthPart = Number.parseInt(row.billingMonth.slice(5, 7), 10);
    if (!Number.isInteger(monthPart) || monthPart < 1 || monthPart > 12) continue;

    filteredRows.push(row);
    accumulateRow(summary, row);
    accumulateRow(months[monthPart - 1]!, row);
  }

  finalizeRate(summary);
  for (const m of months) {
    finalizeRate(m);
  }

  const yearsSet = new Set<number>(availableYears);
  yearsSet.add(year);
  const sortedYears = [...yearsSet].sort((a, b) => b - a);

  return {
    year,
    availableYears: sortedYears,
    summary,
    months,
    invoices: filteredRows,
  };
}
