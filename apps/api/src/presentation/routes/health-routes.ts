import { Router } from 'express';
import type { GetSystemHealthUseCase } from '../../application/use-cases/get-system-health';

export function createHealthRouter(getSystemHealth: GetSystemHealthUseCase): Router {
  const router = Router();

  router.get('/health', async (_req, res, next) => {
    try {
      const report = await getSystemHealth.execute();
      res.status(200).json(report);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
