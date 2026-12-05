import type {
  AssignNewTenantInput,
  AssignTenantResult,
  BulkUpdateRoomPricesInput,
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
