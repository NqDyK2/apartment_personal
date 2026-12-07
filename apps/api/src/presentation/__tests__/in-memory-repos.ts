import type {
  ActiveTenancySummary,
  AssignTenantResult,
  BillingDraftResponse,
  BulkUpdateRoomPricesInput,
  CoTenantDto,
  CreateRoomInput,
  InvoiceDto,
  LandlordInvoiceItem,
  PaymentStatus,
  PublicRoomOption,
  RoomDto,
  UpdateRoomInput,
} from '@motel/shared';
import { ApplicationError } from '../../application/errors/application-error';
import type {
  BillingRepositoryPort,
  UpsertMonthlyInvoicePersistenceInput,
} from '../../application/ports/billing-ports';
import type {
  AssignNewTenantPersistenceInput,
  RoomRepositoryPort,
} from '../../application/ports/room-tenancy-ports';
import { buildInitialMoveInInvoice } from '../../domain/services/tenancy-turnover';
export { InMemoryLandlordRepo } from './in-memory-landlord-repo';

export class InMemoryRoomTenancyRepo implements RoomRepositoryPort, BillingRepositoryPort {
  public rooms: RoomDto[] = [];
  public tenancies: Array<ActiveTenancySummary & { roomId: number; status: 'ACTIVE' | 'ENDED' }> = [];
  public coTenants: CoTenantDto[] = [];
  public invoices: InvoiceDto[] = [];
  private roomSeq = 1;
  private tenancySeq = 1;
  private coTenantSeq = 1;
  private invoiceSeq = 1;

  async listRoomsWithActiveTenancy(): Promise<RoomDto[]> {
    return this.rooms.map((r) => ({
      ...r,
      activeTenancy: this.getActiveTenancy(r.id),
    }));
  }

  async listPublicOccupiedRooms(): Promise<PublicRoomOption[]> {
    return this.rooms
      .filter((r) => r.status === 'OCCUPIED')
      .map((r) => ({ id: r.id, code: r.code, name: r.name }));
  }

  async findRoomById(roomId: number): Promise<RoomDto | null> {
    const room = this.rooms.find((r) => r.id === roomId);
    if (!room) return null;
    return { ...room, activeTenancy: this.getActiveTenancy(roomId) };
  }

  async createRoom(input: CreateRoomInput): Promise<RoomDto> {
    if (this.rooms.some((r) => r.code === input.code)) {
      throw new ApplicationError('ROOM_CODE_EXISTS', `Mã phòng "${input.code}" đã tồn tại.`, 409);
    }
    const now = new Date().toISOString();
    const room: RoomDto = {
      id: this.roomSeq++,
      ...input,
      floor: input.floor ?? 1,
      utilityGroupCode: input.utilityGroupCode ?? null,
      commonServiceFeeVnd: input.commonServiceFeeVnd ?? 300_000,
      extraFeeVnd: input.extraFeeVnd ?? 0,
      extraFeeNote: input.extraFeeNote ?? '',
      status: 'AVAILABLE',
      activeTenancy: null,
      createdAt: now,
      updatedAt: now,
    };
    this.rooms.push(room);
    return room;
  }

  async seedPresetRoomsIfMissing(
    presetRooms: CreateRoomInput[]
  ): Promise<{ createdCount: number; rooms: RoomDto[] }> {
    let createdCount = 0;
    for (const item of presetRooms) {
      if (!this.rooms.some((r) => r.code === item.code)) {
        await this.createRoom(item);
        createdCount += 1;
      }
    }
    return { createdCount, rooms: await this.listRoomsWithActiveTenancy() };
  }

  async updateRoom(roomId: number, input: UpdateRoomInput): Promise<RoomDto | null> {
    const room = this.rooms.find((r) => r.id === roomId);
    if (!room) return null;
    Object.assign(room, input, { updatedAt: new Date().toISOString() });
    return { ...room, activeTenancy: this.getActiveTenancy(roomId) };
  }

  async bulkUpdateRoomPrices(
    input: BulkUpdateRoomPricesInput
  ): Promise<{ updatedCount: number; rooms: RoomDto[] }> {
    let updatedCount = 0;
    const now = new Date().toISOString();
    for (const room of this.rooms) {
      const matches =
        input.scope === 'ALL' ||
        (input.scope === 'FLOOR' && room.floor === input.floor) ||
        (input.scope === 'SELECTED' && (input.roomIds ?? []).includes(room.id));
      if (!matches) continue;

      if (input.baseRentVnd !== undefined) room.baseRentVnd = input.baseRentVnd;
      if (input.electricUnitPriceVnd !== undefined) {
        room.electricUnitPriceVnd = input.electricUnitPriceVnd;
      }
      if (input.waterUnitPriceVnd !== undefined) {
        room.waterUnitPriceVnd = input.waterUnitPriceVnd;
      }
      if (input.commonServiceFeeVnd !== undefined) {
        room.commonServiceFeeVnd = input.commonServiceFeeVnd;
      }
      if (input.extraFeeVnd !== undefined) {
        room.extraFeeVnd = input.extraFeeVnd;
      }
      if (input.extraFeeNote !== undefined) {
        room.extraFeeNote = input.extraFeeNote;
      }
      room.updatedAt = now;
      updatedCount += 1;
    }
    return { updatedCount, rooms: await this.listRoomsWithActiveTenancy() };
  }

  async findActiveTenancyForLogin(
    roomId: number,
    normalizedPhone: string
  ): Promise<{
    room: RoomDto;
    tenancy: ActiveTenancySummary;
    loggedInName: string;
    isPrimaryTenant: boolean;
    coTenantId: number | null;
  } | null> {
    const room = await this.findRoomById(roomId);
    if (!room || !room.activeTenancy) return null;
    if (room.activeTenancy.tenantPhone === normalizedPhone) {
      return {
        room,
        tenancy: room.activeTenancy,
        loggedInName: room.activeTenancy.tenantName,
        isPrimaryTenant: true,
        coTenantId: null,
      };
    }
    const co = this.coTenants.find(
      (c) => c.tenancyId === room.activeTenancy!.id && c.phone === normalizedPhone
    );
    if (!co) return null;
    return {
      room,
      tenancy: room.activeTenancy,
      loggedInName: co.fullName,
      isPrimaryTenant: false,
      coTenantId: co.id,
    };
  }

  async listCoTenants(tenancyId: number): Promise<CoTenantDto[]> {
    return this.coTenants.filter((c) => c.tenancyId === tenancyId);
  }

  async addCoTenant(
    tenancyId: number,
    input: { fullName: string; normalizedPhone: string }
  ): Promise<CoTenantDto> {
    const tenancy = this.tenancies.find((t) => t.id === tenancyId && t.status === 'ACTIVE');
    if (!tenancy) {
      throw new ApplicationError('TENANCY_NOT_ACTIVE', 'Đợt thuê này không còn hoạt động.', 400);
    }
    if (
      tenancy.tenantPhone === input.normalizedPhone ||
      this.coTenants.some((c) => c.tenancyId === tenancyId && c.phone === input.normalizedPhone)
    ) {
      throw new ApplicationError(
        'CO_TENANT_PHONE_EXISTS',
        'Số điện thoại này đã tồn tại trong phòng.',
        409
      );
    }
    const created: CoTenantDto = {
      id: this.coTenantSeq++,
      tenancyId,
      fullName: input.fullName,
      phone: input.normalizedPhone,
      createdAt: new Date().toISOString(),
    };
    this.coTenants.push(created);
    return created;
  }

  async removeCoTenant(tenancyId: number, coTenantId: number): Promise<boolean> {
    const idx = this.coTenants.findIndex((c) => c.id === coTenantId && c.tenancyId === tenancyId);
    if (idx === -1) return false;
    this.coTenants.splice(idx, 1);
    return true;
  }

  async assignNewTenantTransactional(
    input: AssignNewTenantPersistenceInput
  ): Promise<AssignTenantResult> {
    const room = this.rooms.find((r) => r.id === input.roomId);
    if (!room) {
      throw new ApplicationError('ROOM_NOT_FOUND', `Không tìm thấy phòng #${input.roomId}.`, 404);
    }

    let endedPreviousTenancyId: number | null = null;
    for (const t of this.tenancies) {
      if (t.roomId === input.roomId && t.status === 'ACTIVE') {
        t.status = 'ENDED';
        endedPreviousTenancyId = t.id;
      }
    }

    const newTenancy = {
      id: this.tenancySeq++,
      roomId: input.roomId,
      tenantName: input.tenantName,
      tenantPhone: input.normalizedPhone,
      tenantNote: input.tenantNote,
      initialElectricIndex: input.initialElectricIndex,
      initialWaterIndex: input.initialWaterIndex,
      startDate: new Date().toISOString(),
      coTenants: [],
      status: 'ACTIVE' as const,
    };
    this.tenancies.push(newTenancy);
    room.status = 'OCCUPIED';

    const payload = buildInitialMoveInInvoice({
      roomId: room.id,
      tenancyId: newTenancy.id,
      billingMonth: input.billingMonth,
      baseRentVnd: room.baseRentVnd,
      commonServiceFeeVnd: room.commonServiceFeeVnd,
      electricUnitPriceVnd: room.electricUnitPriceVnd,
      waterUnitPriceVnd: room.waterUnitPriceVnd,
      initialElectricIndex: input.initialElectricIndex,
      initialWaterIndex: input.initialWaterIndex,
    });

    const invoice: InvoiceDto = {
      id: this.invoiceSeq++,
      ...payload,
      electricPhotoPath: null,
      waterPhotoPath: null,
      paymentStatus: 'UNPAID',
      paidAt: null,
      createdAt: new Date().toISOString(),
    };
    this.invoices.push(invoice);

    return {
      room: { ...room, activeTenancy: this.getActiveTenancy(room.id) },
      initialInvoice: invoice,
      endedPreviousTenancyId,
    };
  }

  async listInvoicesForTenancy(tenancyId: number): Promise<InvoiceDto[]> {
    return this.invoices.filter((inv) => inv.tenancyId === tenancyId);
  }

  async getBillingDraft(
    roomId: number,
    billingMonth: string
  ): Promise<BillingDraftResponse | null> {
    const room = await this.findRoomById(roomId);
    if (!room || !room.activeTenancy) return null;

    const existingInvoice =
      this.invoices.find(
        (i) => i.tenancyId === room.activeTenancy!.id && i.billingMonth === billingMonth
      ) ?? null;

    const prevCycle = [...this.invoices]
      .filter((i) => i.tenancyId === room.activeTenancy!.id && i.billingMonth !== billingMonth)
      .sort((a, b) => b.billingMonth.localeCompare(a.billingMonth))[0];

    return {
      roomId: room.id,
      roomCode: room.code,
      roomName: room.name,
      utilityGroupCode: room.utilityGroupCode,
      tenancyId: room.activeTenancy.id,
      tenantName: room.activeTenancy.tenantName,
      billingMonth,
      suggestedPrevElectricIndex:
        existingInvoice?.prevElectricIndex ??
        prevCycle?.currElectricIndex ??
        room.activeTenancy.initialElectricIndex,
      suggestedPrevWaterIndex:
        existingInvoice?.prevWaterIndex ??
        prevCycle?.currWaterIndex ??
        room.activeTenancy.initialWaterIndex,
      roomRentVnd: room.baseRentVnd,
      commonServiceFeeVnd: room.commonServiceFeeVnd,
      extraFeeVnd: room.extraFeeVnd,
      extraFeeNote: room.extraFeeNote,
      electricUnitPriceVnd: room.electricUnitPriceVnd,
      waterUnitPriceVnd: room.waterUnitPriceVnd,
      existingInvoice,
    };
  }

  async upsertMonthlyInvoice(input: UpsertMonthlyInvoicePersistenceInput): Promise<InvoiceDto> {
    const existing = this.invoices.find(
      (i) => i.tenancyId === input.tenancyId && i.billingMonth === input.billingMonth
    );
    if (existing) {
      Object.assign(existing, input, { invoiceType: 'MONTHLY_CYCLE' as const });
      return existing;
    }
    const created: InvoiceDto = {
      id: this.invoiceSeq++,
      ...input,
      invoiceType: 'MONTHLY_CYCLE',
      paymentStatus: 'UNPAID',
      paidAt: null,
      createdAt: new Date().toISOString(),
    };
    this.invoices.push(created);
    return created;
  }

  async listMonthlyInvoicesForLandlord(billingMonth: string): Promise<LandlordInvoiceItem[]> {
    return this.invoices
      .filter((i) => {
        if (i.billingMonth !== billingMonth) return false;
        const tenancy = this.tenancies.find((t) => t.id === i.tenancyId);
        return tenancy?.status === 'ACTIVE';
      })
      .map((i) => {
        const room = this.rooms.find((r) => r.id === i.roomId)!;
        const tenancy = this.tenancies.find((t) => t.id === i.tenancyId)!;
        return {
          ...i,
          roomCode: room.code,
          roomName: room.name,
          roomFloor: room.floor,
          tenantName: tenancy.tenantName,
          tenantPhone: tenancy.tenantPhone,
        };
      });
  }

  async updateInvoicePaymentStatus(
    invoiceId: number,
    paymentStatus: PaymentStatus
  ): Promise<InvoiceDto | null> {
    const inv = this.invoices.find((i) => i.id === invoiceId);
    if (!inv) return null;
    inv.paymentStatus = paymentStatus;
    inv.paidAt = paymentStatus === 'PAID' ? new Date().toISOString() : null;
    return inv;
  }

  async findInvoiceByPhotoPath(photoPath: string): Promise<InvoiceDto | null> {
    return (
      this.invoices.find(
        (i) => i.electricPhotoPath === photoPath || i.waterPhotoPath === photoPath
      ) ?? null
    );
  }

  private getActiveTenancy(roomId: number): ActiveTenancySummary | null {
    const found = this.tenancies.find((t) => t.roomId === roomId && t.status === 'ACTIVE');
    if (!found) return null;
    const { roomId: _r, status: _s, ...summary } = found;
    return {
      ...summary,
      coTenants: this.coTenants.filter((c) => c.tenancyId === found.id),
    };
  }
}
