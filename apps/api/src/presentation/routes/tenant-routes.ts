import { AddCoTenantSchema } from '@motel/shared';
import { Router } from 'express';
import { ApplicationError } from '../../application/errors/application-error';
import type {
  ListTenancyInvoicesUseCase,
  ManageCoTenantsUseCase,
} from '../../application/use-cases/room-tenancy-use-cases';
import { requireRole, type AuthenticatedRequest } from '../middlewares/auth-middleware';

export interface TenantRouterDeps {
  listTenancyInvoices: ListTenancyInvoicesUseCase;
  manageCoTenants: ManageCoTenantsUseCase;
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

  router.get('/tenant/co-tenants', async (req: AuthenticatedRequest, res, next) => {
    try {
      const session = req.authSession;
      if (!session || session.role !== 'TENANT') {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Không có quyền truy cập.' } });
        return;
      }
      const result = await deps.manageCoTenants.getRoomMembersForTenancy(
        session.roomId,
        session.tenancyId
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/tenant/co-tenants', async (req: AuthenticatedRequest, res, next) => {
    try {
      const session = req.authSession;
      if (!session || session.role !== 'TENANT') {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Không có quyền truy cập.' } });
        return;
      }
      const input = AddCoTenantSchema.parse(req.body);
      const coTenant = await deps.manageCoTenants.addByTenancy(session.tenancyId, input);
      res.status(201).json({ coTenant });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/tenant/co-tenants/:coTenantId', async (req: AuthenticatedRequest, res, next) => {
    try {
      const session = req.authSession;
      if (!session || session.role !== 'TENANT') {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Không có quyền truy cập.' } });
        return;
      }
      const coTenantId = Number(req.params.coTenantId);
      if (!Number.isInteger(coTenantId) || coTenantId <= 0) {
        throw new ApplicationError('INVALID_ID', 'Mã người ở cùng không hợp lệ.', 400);
      }
      if (session.coTenantId !== null && session.coTenantId === coTenantId) {
        throw new ApplicationError(
          'CANNOT_REMOVE_SELF',
          'Bạn không thể tự xóa chính mình khỏi danh sách phòng.',
          403
        );
      }
      await deps.manageCoTenants.removeByTenancy(session.tenancyId, coTenantId);
      res.status(200).json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
