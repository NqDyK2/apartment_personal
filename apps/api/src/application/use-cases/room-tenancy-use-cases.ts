import type {
  AddCoTenantInput,
  AssignNewTenantInput,
  AssignTenantResult,
  BulkUpdateRoomPricesInput,
  CoTenantDto,
  CreateRoomInput,
  InvoiceDto,
  PublicRoomOption,
  RoomDto,
  UpdateRoomInput,
} from '@motel/shared';
import { buildDefault7FloorBuildingPreset } from '../../domain/services/building-preset';
import { normalizeTenantPhone } from '../../domain/services/phone-normalizer';
import { getCurrentBillingMonth } from '../../domain/services/tenancy-turnover';
import { ApplicationError } from '../errors/application-error';
import type { RoomRepositoryPort } from '../ports/room-tenancy-ports';

export class ListRoomsUseCase {
  constructor(private readonly roomRepo: RoomRepositoryPort) {}

  execute(): Promise<RoomDto[]> {
    return this.roomRepo.listRoomsWithActiveTenancy();
  }
}

export class ListPublicOccupiedRoomsUseCase {
  constructor(private readonly roomRepo: RoomRepositoryPort) {}

  execute(): Promise<PublicRoomOption[]> {
    return this.roomRepo.listPublicOccupiedRooms();
  }
}

export class CreateRoomUseCase {
  constructor(private readonly roomRepo: RoomRepositoryPort) {}

  execute(input: CreateRoomInput): Promise<RoomDto> {
    return this.roomRepo.createRoom(input);
  }
}

export class UpdateRoomUseCase {
  constructor(private readonly roomRepo: RoomRepositoryPort) {}

  async execute(roomId: number, input: UpdateRoomInput): Promise<RoomDto> {
    const updated = await this.roomRepo.updateRoom(roomId, input);
    if (!updated) {
      throw new ApplicationError('ROOM_NOT_FOUND', `Không tìm thấy phòng #${roomId}.`, 404);
    }
    return updated;
  }
}

export class AssignNewTenantUseCase {
  constructor(private readonly roomRepo: RoomRepositoryPort) {}

  async execute(roomId: number, input: AssignNewTenantInput): Promise<AssignTenantResult> {
    const existingRoom = await this.roomRepo.findRoomById(roomId);
    if (!existingRoom) {
      throw new ApplicationError('ROOM_NOT_FOUND', `Không tìm thấy phòng #${roomId}.`, 404);
    }

    const normalizedPhone = normalizeTenantPhone(input.tenantPhone);
    const billingMonth = input.billingMonth || getCurrentBillingMonth();

    return this.roomRepo.assignNewTenantTransactional({
      roomId,
      tenantName: input.tenantName.trim(),
      normalizedPhone,
      tenantNote: (input.tenantNote || '').trim(),
      initialElectricIndex: input.initialElectricIndex,
      initialWaterIndex: input.initialWaterIndex,
      billingMonth,
    });
  }
}

export class ListTenancyInvoicesUseCase {
  constructor(private readonly roomRepo: RoomRepositoryPort) {}

  execute(tenancyId: number): Promise<InvoiceDto[]> {
    return this.roomRepo.listInvoicesForTenancy(tenancyId);
  }
}

export class SeedPresetRoomsUseCase {
  constructor(private readonly roomRepo: RoomRepositoryPort) {}

  execute(): Promise<{ createdCount: number; rooms: RoomDto[] }> {
    const preset = buildDefault7FloorBuildingPreset();
    return this.roomRepo.seedPresetRoomsIfMissing(preset);
  }
}

export class BulkUpdateRoomPricesUseCase {
  constructor(private readonly roomRepo: RoomRepositoryPort) {}

  execute(input: BulkUpdateRoomPricesInput): Promise<{ updatedCount: number; rooms: RoomDto[] }> {
    return this.roomRepo.bulkUpdateRoomPrices(input);
  }
}

export class ManageCoTenantsUseCase {
  constructor(private readonly roomRepo: RoomRepositoryPort) {}

  listByTenancy(tenancyId: number): Promise<CoTenantDto[]> {
    return this.roomRepo.listCoTenants(tenancyId);
  }

  async getRoomMembersForTenancy(
    roomId: number,
    tenancyId: number
  ): Promise<{
    primaryTenant: { fullName: string; phone: string } | null;
    coTenants: CoTenantDto[];
  }> {
    const room = await this.roomRepo.findRoomById(roomId);
    const primaryTenant =
      room?.activeTenancy && room.activeTenancy.id === tenancyId
        ? {
            fullName: room.activeTenancy.tenantName,
            phone: room.activeTenancy.tenantPhone,
          }
        : null;
    const coTenants = await this.roomRepo.listCoTenants(tenancyId);
    return { primaryTenant, coTenants };
  }

  async addByTenancy(tenancyId: number, input: AddCoTenantInput): Promise<CoTenantDto> {
    const normalizedPhone = normalizeTenantPhone(input.phone);
    return this.roomRepo.addCoTenant(tenancyId, {
      fullName: input.fullName.trim(),
      normalizedPhone,
    });
  }

  async addByRoom(roomId: number, input: AddCoTenantInput): Promise<CoTenantDto> {
    const room = await this.roomRepo.findRoomById(roomId);
    if (!room || !room.activeTenancy) {
      throw new ApplicationError(
        'ROOM_NOT_OCCUPIED',
        `Phòng #${roomId} hiện chưa có người thuê chính để thêm người ở cùng.`,
        400
      );
    }
    return this.addByTenancy(room.activeTenancy.id, input);
  }

  async removeByTenancy(tenancyId: number, coTenantId: number): Promise<void> {
    const deleted = await this.roomRepo.removeCoTenant(tenancyId, coTenantId);
    if (!deleted) {
      throw new ApplicationError('CO_TENANT_NOT_FOUND', 'Không tìm thấy người ở cùng này.', 404);
    }
  }

  async removeByRoom(roomId: number, coTenantId: number): Promise<void> {
    const room = await this.roomRepo.findRoomById(roomId);
    if (!room || !room.activeTenancy) {
      throw new ApplicationError('ROOM_NOT_OCCUPIED', `Phòng #${roomId} hiện không có đợt thuê đang hoạt động.`, 400);
    }
    await this.removeByTenancy(room.activeTenancy.id, coTenantId);
  }
}
