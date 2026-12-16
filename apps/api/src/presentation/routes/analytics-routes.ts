import { RevenueYearSchema } from '@motel/shared';
import { Router } from 'express';
import type { GetAnnualRevenueAnalyticsUseCase } from '../../application/use-cases/analytics-use-cases';
import { requireRole } from '../middlewares/auth-middleware';

export interface AnalyticsRouterDeps {
  getAnnualRevenue: GetAnnualRevenueAnalyticsUseCase;
}

export function createAnalyticsRouter(deps: AnalyticsRouterDeps): Router {
  const router = Router();

  router.get('/analytics/revenue', requireRole('LANDLORD'), async (req, res, next) => {
    try {
      const rawYear =
        typeof req.query.year === 'string' && req.query.year.trim() !== ''
          ? req.query.year
          : String(new Date().getFullYear());
      const year = RevenueYearSchema.parse(rawYear);
      const analytics = await deps.getAnnualRevenue.execute(year);
      res.status(200).json(analytics);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
