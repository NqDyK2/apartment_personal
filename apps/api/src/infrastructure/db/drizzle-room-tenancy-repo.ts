import { and, asc, desc, eq, inArray } from 'drizzle-orm';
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
import { ApplicationError } from '../../application/errors/application-error';
import type {
  AssignNewTenantPersistenceInput,
  RoomRepositoryPort,
} from '../../application/ports/room-tenancy-ports';
import { buildInitialMoveInInvoice } from '../../domain/services/tenancy-turnover';
import { getDb } from './client';
import {
  deleteCoTenant,
  fetchCoTenantsMap,
  insertCoTenant,
} from './drizzle-co-tenant-queries';
import { mapInvoice, mapRoom, mapTenancy } from './drizzle-mappers';
import { invoices, rooms, tenancies, tenancyCoTenants } from './schema';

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
    const coTenantsMap = await fetchCoTenantsMap(activeTenancyRows.map((t) => t.id));

    return roomRows.map((r) => {
      const t = byRoomId.get(r.id) ?? null;
      return mapRoom(r, t, t ? (coTenantsMap.get(t.id) ?? []) : []);
    });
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
  ): Promise<{
    room: RoomDto;
    tenancy: ActiveTenancySummary;
    loggedInName: string;
    isPrimaryTenant: boolean;
    coTenantId: number | null;
  } | null> {
    const db = getDb();
    const [roomRow] = await db.select().from(rooms).where(eq(rooms.id, roomId)).limit(1);
    if (!roomRow) return null;

    const [activeTenancy] = await db
      .select()
      .from(tenancies)
      .where(and(eq(tenancies.roomId, roomId), eq(tenancies.status, 'ACTIVE')))
      .limit(1);

    if (!activeTenancy) return null;

    const coTenantsMap = await fetchCoTenantsMap([activeTenancy.id]);
    const coTenants = coTenantsMap.get(activeTenancy.id) ?? [];

    if (activeTenancy.tenantPhone === normalizedPhone) {
      return {
        room: mapRoom(roomRow, activeTenancy, coTenants),
        tenancy: mapTenancy(activeTenancy, coTenants),
        loggedInName: activeTenancy.tenantName,
        isPrimaryTenant: true,
        coTenantId: null,
      };
    }

    const [coTenantRow] = await db
      .select()
      .from(tenancyCoTenants)
      .where(
        and(
          eq(tenancyCoTenants.tenancyId, activeTenancy.id),
          eq(tenancyCoTenants.phone, normalizedPhone)
        )
      )
      .limit(1);

    if (!coTenantRow) return null;

    return {
      room: mapRoom(roomRow, activeTenancy, coTenants),
      tenancy: mapTenancy(activeTenancy, coTenants),
      loggedInName: coTenantRow.fullName,
      isPrimaryTenant: false,
      coTenantId: coTenantRow.id,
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

  async listCoTenants(tenancyId: number): Promise<CoTenantDto[]> {
    const map = await fetchCoTenantsMap([tenancyId]);
    return map.get(tenancyId) ?? [];
  }

  addCoTenant(
    tenancyId: number,
    input: { fullName: string; normalizedPhone: string }
  ): Promise<CoTenantDto> {
    return insertCoTenant(tenancyId, input);
  }

  removeCoTenant(tenancyId: number, coTenantId: number): Promise<boolean> {
    return deleteCoTenant(tenancyId, coTenantId);
  }
}
