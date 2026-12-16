import type { AnnualRevenueAnalyticsResponse } from '@motel/shared';
import type { AnalyticsRepositoryPort } from '../ports/analytics-ports';
import { aggregateAnnualRevenue } from '../../domain/services/revenue-aggregator';

export class GetAnnualRevenueAnalyticsUseCase {
  constructor(private readonly analyticsRepo: AnalyticsRepositoryPort) {}

  async execute(year: number): Promise<AnnualRevenueAnalyticsResponse> {
    const [rows, availableYears] = await Promise.all([
      this.analyticsRepo.listInvoicesForYear(year),
      this.analyticsRepo.listAvailableBillingYears(),
    ]);

    return aggregateAnnualRevenue(year, rows, availableYears);
  }
}
