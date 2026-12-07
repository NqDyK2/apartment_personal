import type {
  ActiveTenancySummary,
  AssignTenantResult,
  BulkUpdateRoomPricesInput,
  CoTenantDto,
  CreateRoomInput,
  InvoiceDto,
  PublicRoomOption,
  RoomDto,
  UpdateRoomInput,
} from '@motel/shared';

export interface AssignNewTenantPersistenceInput {
  roomId: number;
  tenantName: string;
  normalizedPhone: string;
  tenantNote: string;
  initialElectricIndex: number;
  initialWaterIndex: number;
  billingMonth: string;
}

export interface RoomRepositoryPort {
  listRoomsWithActiveTenancy(): Promise<RoomDto[]>;
  listPublicOccupiedRooms(): Promise<PublicRoomOption[]>;
  findRoomById(roomId: number): Promise<RoomDto | null>;
  createRoom(input: CreateRoomInput): Promise<RoomDto>;
  updateRoom(roomId: number, input: UpdateRoomInput): Promise<RoomDto | null>;
  bulkUpdateRoomPrices(
    input: BulkUpdateRoomPricesInput
  ): Promise<{ updatedCount: number; rooms: RoomDto[] }>;
  seedPresetRoomsIfMissing(presetRooms: CreateRoomInput[]): Promise<{ createdCount: number; rooms: RoomDto[] }>;
  findActiveTenancyForLogin(
    roomId: number,
    normalizedPhone: string
  ): Promise<{
    room: RoomDto;
    tenancy: ActiveTenancySummary;
    loggedInName: string;
    isPrimaryTenant: boolean;
    coTenantId: number | null;
  } | null>;
  assignNewTenantTransactional(input: AssignNewTenantPersistenceInput): Promise<AssignTenantResult>;
  listInvoicesForTenancy(tenancyId: number): Promise<InvoiceDto[]>;
  listCoTenants(tenancyId: number): Promise<CoTenantDto[]>;
  addCoTenant(
    tenancyId: number,
    input: { fullName: string; normalizedPhone: string }
  ): Promise<CoTenantDto>;
  removeCoTenant(tenancyId: number, coTenantId: number): Promise<boolean>;
}
