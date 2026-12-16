import type { RevenueInvoiceRow } from '@motel/shared';

export interface AnalyticsRepositoryPort {
  listInvoicesForYear(year: number): Promise<RevenueInvoiceRow[]>;
  listAvailableBillingYears(): Promise<number[]>;
}
