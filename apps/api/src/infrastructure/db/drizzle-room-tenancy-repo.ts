import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import type {
  ActiveTenancySummary,
  AssignTenantResult,
  BulkUpdateRoomPricesInput,
  CreateRoomInput,
  InvoiceDto,
  PublicRoomOption,
  RoomDto,
  UpdateRoomInput,
} from '@motel/shared';
import { ApplicationError } from '../../application/errors/application-error';
import type {
  AssignNewTenantPersistenceInput,
  RoomRepositoryPort,
} from '../../application/ports/room-tenancy-ports';
import { buildInitialMoveInInvoice } from '../../domain/services/tenancy-turnover';
import { getDb } from './client';
import { invoices, rooms, tenancies } from './schema';

function mapTenancy(row: typeof tenancies.$inferSelect): ActiveTenancySummary {
  return {
    id: row.id,
    tenantName: row.tenantName,
    tenantPhone: row.tenantPhone,
    tenantNote: row.tenantNote,
    initialElectricIndex: row.initialElectricIndex,
    initialWaterIndex: row.initialWaterIndex,
    startDate: row.startDate.toISOString(),
  };
}

function mapRoom(
  row: typeof rooms.$inferSelect,
  activeTenancy: typeof tenancies.$inferSelect | null
): RoomDto {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    floor: row.floor,
    utilityGroupCode: row.utilityGroupCode ?? null,
    baseRentVnd: row.baseRentVnd,
    electricUnitPriceVnd: row.electricUnitPriceVnd,
    waterUnitPriceVnd: row.waterUnitPriceVnd,
    commonServiceFeeVnd: row.commonServiceFeeVnd,
    extraFeeVnd: row.extraFeeVnd,
    extraFeeNote: row.extraFeeNote,
    status: row.status === 'OCCUPIED' ? 'OCCUPIED' : 'AVAILABLE',
    activeTenancy: activeTenancy ? mapTenancy(activeTenancy) : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapInvoice(row: typeof invoices.$inferSelect): InvoiceDto {
  return {
    id: row.id,
    roomId: row.roomId,
    tenancyId: row.tenancyId,
    billingMonth: row.billingMonth,
    invoiceType: row.invoiceType === 'MONTHLY_CYCLE' ? 'MONTHLY_CYCLE' : 'INITIAL_MOVE_IN',
    roomRentVnd: row.roomRentVnd,
    commonServiceFeeVnd: row.commonServiceFeeVnd,
    extraFeeVnd: row.extraFeeVnd,
    extraFeeNote: row.extraFeeNote,
    prevElectricIndex: row.prevElectricIndex,
    currElectricIndex: row.currElectricIndex,
    electricUsage: row.electricUsage,
    electricUnitPriceVnd: row.electricUnitPriceVnd,
    electricFeeVnd: row.electricFeeVnd,
    electricPhotoPath: row.electricPhotoPath ?? null,
    prevWaterIndex: row.prevWaterIndex,
    currWaterIndex: row.currWaterIndex,
    waterUsage: row.waterUsage,
    waterUnitPriceVnd: row.waterUnitPriceVnd,
    waterFeeVnd: row.waterFeeVnd,
    waterPhotoPath: row.waterPhotoPath ?? null,
    totalAmountVnd: row.totalAmountVnd,
    paymentStatus: row.paymentStatus === 'PAID' ? 'PAID' : 'UNPAID',
    paidAt: row.paidAt ? row.paidAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export class DrizzleRoomTenancyRepository implements RoomRepositoryPort {
  async listRoomsWithActiveTenancy(): Promise<RoomDto[]> {
    const db = getDb();
    const roomRows = await db.select().from(rooms).orderBy(asc(rooms.floor), asc(rooms.code));
    const activeTenancyRows = await db
      .select()
      .from(tenancies)
      .where(eq(tenancies.status, 'ACTIVE'));

    const byRoomId = new Map<number, typeof tenancies.$inferSelect>();
    for (const t of activeTenancyRows) {
      byRoomId.set(t.roomId, t);
    }

    return roomRows.map((r) => mapRoom(r, byRoomId.get(r.id) ?? null));
  }

  async listPublicOccupiedRooms(): Promise<PublicRoomOption[]> {
    const db = getDb();
    const rows = await db
      .select({ id: rooms.id, code: rooms.code, name: rooms.name })
      .from(rooms)
      .where(eq(rooms.status, 'OCCUPIED'))
      .orderBy(asc(rooms.floor), asc(rooms.code));
    return rows;
  }

  async findRoomById(roomId: number): Promise<RoomDto | null> {
    const db = getDb();
    const [roomRow] = await db.select().from(rooms).where(eq(rooms.id, roomId)).limit(1);
    if (!roomRow) return null;

    const [activeTenancy] = await db
      .select()
      .from(tenancies)
      .where(and(eq(tenancies.roomId, roomId), eq(tenancies.status, 'ACTIVE')))
      .limit(1);

    return mapRoom(roomRow, activeTenancy ?? null);
  }

  async createRoom(input: CreateRoomInput): Promise<RoomDto> {
    const db = getDb();
    try {
      const [created] = await db
        .insert(rooms)
        .values({
          code: input.code,
          name: input.name,
          floor: input.floor,
          utilityGroupCode: input.utilityGroupCode ?? null,
          baseRentVnd: input.baseRentVnd,
          electricUnitPriceVnd: input.electricUnitPriceVnd,
          waterUnitPriceVnd: input.waterUnitPriceVnd,
          commonServiceFeeVnd: input.commonServiceFeeVnd,
          extraFeeVnd: input.extraFeeVnd,
          extraFeeNote: input.extraFeeNote ?? '',
          status: 'AVAILABLE',
        })
        .returning();
      if (!created) {
        throw new Error('Failed to insert room');
      }
      return mapRoom(created, null);
    } catch (err) {
      if (err instanceof Error && err.message.toLowerCase().includes('unique')) {
        throw new ApplicationError(
          'ROOM_CODE_EXISTS',
          `Mã phòng "${input.code}" đã tồn tại.`,
          409
        );
      }
      throw err;
    }
  }

  async updateRoom(roomId: number, input: UpdateRoomInput): Promise<RoomDto | null> {
    const db = getDb();
    const [updated] = await db
      .update(rooms)
      .set({
        ...(input.code !== undefined ? { code: input.code } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.floor !== undefined ? { floor: input.floor } : {}),
        ...(input.utilityGroupCode !== undefined
          ? { utilityGroupCode: input.utilityGroupCode }
          : {}),
        ...(input.baseRentVnd !== undefined ? { baseRentVnd: input.baseRentVnd } : {}),
        ...(input.electricUnitPriceVnd !== undefined
          ? { electricUnitPriceVnd: input.electricUnitPriceVnd }
          : {}),
        ...(input.waterUnitPriceVnd !== undefined
          ? { waterUnitPriceVnd: input.waterUnitPriceVnd }
          : {}),
        ...(input.commonServiceFeeVnd !== undefined
          ? { commonServiceFeeVnd: input.commonServiceFeeVnd }
          : {}),
        ...(input.extraFeeVnd !== undefined ? { extraFeeVnd: input.extraFeeVnd } : {}),
        ...(input.extraFeeNote !== undefined ? { extraFeeNote: input.extraFeeNote } : {}),
        updatedAt: new Date(),
      })
      .where(eq(rooms.id, roomId))
      .returning();

    if (!updated) return null;
    const [activeTenancy] = await db
      .select()
      .from(tenancies)
      .where(and(eq(tenancies.roomId, roomId), eq(tenancies.status, 'ACTIVE')))
      .limit(1);

    return mapRoom(updated, activeTenancy ?? null);
  }

  async bulkUpdateRoomPrices(
    input: BulkUpdateRoomPricesInput
  ): Promise<{ updatedCount: number; rooms: RoomDto[] }> {
    const db = getDb();
    const setValues = {
      ...(input.baseRentVnd !== undefined ? { baseRentVnd: input.baseRentVnd } : {}),
      ...(input.electricUnitPriceVnd !== undefined
        ? { electricUnitPriceVnd: input.electricUnitPriceVnd }
        : {}),
      ...(input.waterUnitPriceVnd !== undefined
        ? { waterUnitPriceVnd: input.waterUnitPriceVnd }
        : {}),
      ...(input.commonServiceFeeVnd !== undefined
        ? { commonServiceFeeVnd: input.commonServiceFeeVnd }
        : {}),
      ...(input.extraFeeVnd !== undefined ? { extraFeeVnd: input.extraFeeVnd } : {}),
      ...(input.extraFeeNote !== undefined ? { extraFeeNote: input.extraFeeNote } : {}),
      updatedAt: new Date(),
    };

    let updatedRows: Array<{ id: number }> = [];
    if (input.scope === 'ALL') {
      updatedRows = await db.update(rooms).set(setValues).returning({ id: rooms.id });
    } else if (input.scope === 'FLOOR' && input.floor !== undefined) {
      updatedRows = await db
        .update(rooms)
        .set(setValues)
        .where(eq(rooms.floor, input.floor))
        .returning({ id: rooms.id });
    } else if (input.scope === 'SELECTED' && input.roomIds && input.roomIds.length > 0) {
      updatedRows = await db
        .update(rooms)
        .set(setValues)
        .where(inArray(rooms.id, input.roomIds))
        .returning({ id: rooms.id });
    }

    const allRooms = await this.listRoomsWithActiveTenancy();
    return { updatedCount: updatedRows.length, rooms: allRooms };
  }

  async seedPresetRoomsIfMissing(
    presetRooms: CreateRoomInput[]
  ): Promise<{ createdCount: number; rooms: RoomDto[] }> {
    const db = getDb();
    let createdCount = 0;

    if (presetRooms.length > 0) {
      const inserted = await db
        .insert(rooms)
        .values(
          presetRooms.map((r) => ({
            code: r.code,
            name: r.name,
            floor: r.floor,
            utilityGroupCode: r.utilityGroupCode ?? null,
            baseRentVnd: r.baseRentVnd,
            electricUnitPriceVnd: r.electricUnitPriceVnd,
            waterUnitPriceVnd: r.waterUnitPriceVnd,
            commonServiceFeeVnd: r.commonServiceFeeVnd,
            extraFeeVnd: r.extraFeeVnd,
            extraFeeNote: r.extraFeeNote ?? '',
            status: 'AVAILABLE',
          }))
        )
        .onConflictDoNothing({ target: rooms.code })
        .returning({ id: rooms.id });
      createdCount = inserted.length;
    }

    const allRooms = await this.listRoomsWithActiveTenancy();
    return { createdCount, rooms: allRooms };
  }

  async findActiveTenancyForLogin(
    roomId: number,
    normalizedPhone: string
  ): Promise<{ room: RoomDto; tenancy: ActiveTenancySummary } | null> {
    const db = getDb();
    const [roomRow] = await db.select().from(rooms).where(eq(rooms.id, roomId)).limit(1);
    if (!roomRow) return null;

    const [tenancyRow] = await db
      .select()
      .from(tenancies)
      .where(
        and(
          eq(tenancies.roomId, roomId),
          eq(tenancies.status, 'ACTIVE'),
          eq(tenancies.tenantPhone, normalizedPhone)
        )
      )
      .limit(1);

    if (!tenancyRow) return null;

    return {
      room: mapRoom(roomRow, tenancyRow),
      tenancy: mapTenancy(tenancyRow),
    };
  }

  async assignNewTenantTransactional(
    input: AssignNewTenantPersistenceInput
  ): Promise<AssignTenantResult> {
    const db = getDb();
    return db.transaction(async (tx) => {
      const [roomRow] = await tx.select().from(rooms).where(eq(rooms.id, input.roomId)).limit(1);
      if (!roomRow) {
        throw new ApplicationError('ROOM_NOT_FOUND', `Không tìm thấy phòng #${input.roomId}.`, 404);
      }

      const [prevActive] = await tx
        .select()
        .from(tenancies)
        .where(and(eq(tenancies.roomId, input.roomId), eq(tenancies.status, 'ACTIVE')))
        .limit(1);

      let endedPreviousTenancyId: number | null = null;
      if (prevActive) {
        await tx
          .update(tenancies)
          .set({ status: 'ENDED', endedAt: new Date() })
          .where(eq(tenancies.id, prevActive.id));
        endedPreviousTenancyId = prevActive.id;
      }

      const [newTenancy] = await tx
        .insert(tenancies)
        .values({
          roomId: input.roomId,
          tenantName: input.tenantName,
          tenantPhone: input.normalizedPhone,
          tenantNote: input.tenantNote,
          initialElectricIndex: input.initialElectricIndex,
          initialWaterIndex: input.initialWaterIndex,
          status: 'ACTIVE',
        })
        .returning();

      if (!newTenancy) {
        throw new Error('Failed to create new tenancy');
      }

      const [updatedRoom] = await tx
        .update(rooms)
        .set({ status: 'OCCUPIED', updatedAt: new Date() })
        .where(eq(rooms.id, input.roomId))
        .returning();

      const invoicePayload = buildInitialMoveInInvoice({
        roomId: input.roomId,
        tenancyId: newTenancy.id,
        billingMonth: input.billingMonth,
        baseRentVnd: roomRow.baseRentVnd,
        commonServiceFeeVnd: roomRow.commonServiceFeeVnd,
        electricUnitPriceVnd: roomRow.electricUnitPriceVnd,
        waterUnitPriceVnd: roomRow.waterUnitPriceVnd,
        initialElectricIndex: input.initialElectricIndex,
        initialWaterIndex: input.initialWaterIndex,
      });

      const [createdInvoice] = await tx.insert(invoices).values(invoicePayload).returning();
      if (!updatedRoom || !createdInvoice) {
        throw new Error('Failed to finalize tenant turnover transaction');
      }

      return {
        room: mapRoom(updatedRoom, newTenancy),
        initialInvoice: mapInvoice(createdInvoice),
        endedPreviousTenancyId,
      };
    });
  }

  async listInvoicesForTenancy(tenancyId: number): Promise<InvoiceDto[]> {
    const db = getDb();
    const rows = await db
      .select()
      .from(invoices)
      .where(eq(invoices.tenancyId, tenancyId))
      .orderBy(desc(invoices.billingMonth), desc(invoices.id));
    return rows.map(mapInvoice);
  }
}
