import { Router } from 'express';
import type { ListTenancyInvoicesUseCase } from '../../application/use-cases/room-tenancy-use-cases';
import { requireRole, type AuthenticatedRequest } from '../middlewares/auth-middleware';

export interface TenantRouterDeps {
  listTenancyInvoices: ListTenancyInvoicesUseCase;
}

export function createTenantRouter(deps: TenantRouterDeps): Router {
  const router = Router();
  router.use('/tenant', requireRole('TENANT'));

  router.get('/tenant/invoices', async (req: AuthenticatedRequest, res, next) => {
    try {
      const session = req.authSession;
      if (!session || session.role !== 'TENANT') {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Không có quyền truy cập.' } });
        return;
      }
      const invoices = await deps.listTenancyInvoices.execute(session.tenancyId);
      res.status(200).json({ session, invoices });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
