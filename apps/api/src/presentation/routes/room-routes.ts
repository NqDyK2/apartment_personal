import {
  AddCoTenantSchema,
  AssignNewTenantSchema,
  BulkUpdateRoomPricesSchema,
  CreateRoomSchema,
  UpdateRoomSchema,
} from '@motel/shared';
import { Router } from 'express';
import { ApplicationError } from '../../application/errors/application-error';
import type {
  AssignNewTenantUseCase,
  BulkUpdateRoomPricesUseCase,
  CreateRoomUseCase,
  ListRoomsUseCase,
  ManageCoTenantsUseCase,
  SeedPresetRoomsUseCase,
  UpdateRoomUseCase,
} from '../../application/use-cases/room-tenancy-use-cases';
import { requireRole } from '../middlewares/auth-middleware';

export interface RoomRouterDeps {
  listRooms: ListRoomsUseCase;
  createRoom: CreateRoomUseCase;
  updateRoom: UpdateRoomUseCase;
  assignNewTenant: AssignNewTenantUseCase;
  seedPresetRooms: SeedPresetRoomsUseCase;
  bulkUpdateRoomPrices: BulkUpdateRoomPricesUseCase;
  manageCoTenants: ManageCoTenantsUseCase;
}

function parseRoomId(rawId: string | undefined): number {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ApplicationError('INVALID_ROOM_ID', 'Mã định danh phòng không hợp lệ.', 400);
  }
  return id;
}

export function createRoomRouter(deps: RoomRouterDeps): Router {
  const router = Router();
  router.use('/rooms', requireRole('LANDLORD'));

  router.get('/rooms', async (_req, res, next) => {
    try {
      const rooms = await deps.listRooms.execute();
      res.status(200).json({ rooms });
    } catch (err) {
      next(err);
    }
  });

  router.post('/rooms', async (req, res, next) => {
    try {
      const input = CreateRoomSchema.parse(req.body);
      const room = await deps.createRoom.execute(input);
      res.status(201).json({ room });
    } catch (err) {
      next(err);
    }
  });

  router.post('/rooms/seed-preset', async (_req, res, next) => {
    try {
      const result = await deps.seedPresetRooms.execute();
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/rooms/bulk-prices', async (req, res, next) => {
    try {
      const input = BulkUpdateRoomPricesSchema.parse(req.body);
      const result = await deps.bulkUpdateRoomPrices.execute(input);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/rooms/:id', async (req, res, next) => {
    try {
      const roomId = parseRoomId(req.params.id);
      const input = UpdateRoomSchema.parse(req.body);
      const room = await deps.updateRoom.execute(roomId, input);
      res.status(200).json({ room });
    } catch (err) {
      next(err);
    }
  });

  router.post('/rooms/:id/assign-tenant', async (req, res, next) => {
    try {
      const roomId = parseRoomId(req.params.id);
      const input = AssignNewTenantSchema.parse(req.body);
      const result = await deps.assignNewTenant.execute(roomId, input);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/rooms/:id/co-tenants', async (req, res, next) => {
    try {
      const roomId = parseRoomId(req.params.id);
      const input = AddCoTenantSchema.parse(req.body);
      const coTenant = await deps.manageCoTenants.addByRoom(roomId, input);
      res.status(201).json({ coTenant });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/rooms/:id/co-tenants/:coTenantId', async (req, res, next) => {
    try {
      const roomId = parseRoomId(req.params.id);
      const coTenantId = parseRoomId(req.params.coTenantId);
      await deps.manageCoTenants.removeByRoom(roomId, coTenantId);
      res.status(200).json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
