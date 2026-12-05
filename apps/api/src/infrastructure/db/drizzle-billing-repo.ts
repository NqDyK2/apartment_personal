import { and, asc, desc, eq, ne, or } from 'drizzle-orm';
import type {
  BillingDraftResponse,
  InvoiceDto,
  LandlordInvoiceItem,
  PaymentStatus,
} from '@motel/shared';
import type {
  BillingRepositoryPort,
  UpsertMonthlyInvoicePersistenceInput,
} from '../../application/ports/billing-ports';
import { getDb } from './client';
import { invoices, rooms, tenancies } from './schema';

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

export class DrizzleBillingRepository implements BillingRepositoryPort {
  async getBillingDraft(
    roomId: number,
    billingMonth: string
  ): Promise<BillingDraftResponse | null> {
    const db = getDb();
    const [roomRow] = await db.select().from(rooms).where(eq(rooms.id, roomId)).limit(1);
    if (!roomRow) return null;

    const [activeTenancy] = await db
      .select()
      .from(tenancies)
      .where(and(eq(tenancies.roomId, roomId), eq(tenancies.status, 'ACTIVE')))
      .limit(1);
    if (!activeTenancy) return null;

    const [existingMonthInvoice] = await db
      .select()
      .from(invoices)
      .where(
        and(eq(invoices.tenancyId, activeTenancy.id), eq(invoices.billingMonth, billingMonth))
      )
      .orderBy(desc(invoices.id))
      .limit(1);

    const [prevCycleInvoice] = await db
      .select()
      .from(invoices)
      .where(
        and(eq(invoices.tenancyId, activeTenancy.id), ne(invoices.billingMonth, billingMonth))
      )
      .orderBy(desc(invoices.billingMonth), desc(invoices.id))
      .limit(1);

    const suggestedPrevElectricIndex =
      existingMonthInvoice?.prevElectricIndex ??
      prevCycleInvoice?.currElectricIndex ??
      activeTenancy.initialElectricIndex;

    const suggestedPrevWaterIndex =
      existingMonthInvoice?.prevWaterIndex ??
      prevCycleInvoice?.currWaterIndex ??
      activeTenancy.initialWaterIndex;

    return {
      roomId: roomRow.id,
      roomCode: roomRow.code,
      roomName: roomRow.name,
      utilityGroupCode: roomRow.utilityGroupCode ?? null,
      tenancyId: activeTenancy.id,
      tenantName: activeTenancy.tenantName,
      billingMonth,
      suggestedPrevElectricIndex,
      suggestedPrevWaterIndex,
      roomRentVnd: roomRow.baseRentVnd,
      commonServiceFeeVnd: roomRow.commonServiceFeeVnd,
      extraFeeVnd: roomRow.extraFeeVnd,
      extraFeeNote: roomRow.extraFeeNote,
      electricUnitPriceVnd: roomRow.electricUnitPriceVnd,
      waterUnitPriceVnd: roomRow.waterUnitPriceVnd,
      existingInvoice: existingMonthInvoice ? mapInvoice(existingMonthInvoice) : null,
    };
  }

  async upsertMonthlyInvoice(input: UpsertMonthlyInvoicePersistenceInput): Promise<InvoiceDto> {
    const db = getDb();
    const [existing] = await db
      .select()
      .from(invoices)
      .where(
        and(
          eq(invoices.tenancyId, input.tenancyId),
          eq(invoices.billingMonth, input.billingMonth)
        )
      )
      .orderBy(desc(invoices.id))
      .limit(1);

    if (existing) {
      const [updated] = await db
        .update(invoices)
        .set({
          invoiceType: 'MONTHLY_CYCLE',
          roomRentVnd: input.roomRentVnd,
          commonServiceFeeVnd: input.commonServiceFeeVnd,
          extraFeeVnd: input.extraFeeVnd,
          extraFeeNote: input.extraFeeNote,
          prevElectricIndex: input.prevElectricIndex,
          currElectricIndex: input.currElectricIndex,
          electricUsage: input.electricUsage,
          electricUnitPriceVnd: input.electricUnitPriceVnd,
          electricFeeVnd: input.electricFeeVnd,
          electricPhotoPath: input.electricPhotoPath,
          prevWaterIndex: input.prevWaterIndex,
          currWaterIndex: input.currWaterIndex,
          waterUsage: input.waterUsage,
          waterUnitPriceVnd: input.waterUnitPriceVnd,
          waterFeeVnd: input.waterFeeVnd,
          waterPhotoPath: input.waterPhotoPath,
          totalAmountVnd: input.totalAmountVnd,
          updatedAt: new Date(),
        })
        .where(eq(invoices.id, existing.id))
        .returning();
      if (!updated) throw new Error('Failed to update monthly invoice');
      return mapInvoice(updated);
    }

    const [created] = await db
      .insert(invoices)
      .values({
        roomId: input.roomId,
        tenancyId: input.tenancyId,
        billingMonth: input.billingMonth,
        invoiceType: 'MONTHLY_CYCLE',
        roomRentVnd: input.roomRentVnd,
        commonServiceFeeVnd: input.commonServiceFeeVnd,
        extraFeeVnd: input.extraFeeVnd,
        extraFeeNote: input.extraFeeNote,
        prevElectricIndex: input.prevElectricIndex,
        currElectricIndex: input.currElectricIndex,
        electricUsage: input.electricUsage,
        electricUnitPriceVnd: input.electricUnitPriceVnd,
        electricFeeVnd: input.electricFeeVnd,
        electricPhotoPath: input.electricPhotoPath,
        prevWaterIndex: input.prevWaterIndex,
        currWaterIndex: input.currWaterIndex,
        waterUsage: input.waterUsage,
        waterUnitPriceVnd: input.waterUnitPriceVnd,
        waterFeeVnd: input.waterFeeVnd,
        waterPhotoPath: input.waterPhotoPath,
        totalAmountVnd: input.totalAmountVnd,
        paymentStatus: 'UNPAID',
      })
      .returning();

    if (!created) throw new Error('Failed to insert monthly invoice');
    return mapInvoice(created);
  }

  async listMonthlyInvoicesForLandlord(billingMonth: string): Promise<LandlordInvoiceItem[]> {
    const db = getDb();
    const rows = await db
      .select({
        invoice: invoices,
        roomCode: rooms.code,
        roomName: rooms.name,
        roomFloor: rooms.floor,
        tenantName: tenancies.tenantName,
        tenantPhone: tenancies.tenantPhone,
      })
      .from(invoices)
      .innerJoin(rooms, eq(invoices.roomId, rooms.id))
      .innerJoin(tenancies, eq(invoices.tenancyId, tenancies.id))
      .where(and(eq(invoices.billingMonth, billingMonth), eq(tenancies.status, 'ACTIVE')))
      .orderBy(asc(rooms.floor), asc(rooms.code), desc(invoices.id));

    return rows.map((r) => ({
      ...mapInvoice(r.invoice),
      roomCode: r.roomCode,
      roomName: r.roomName,
      roomFloor: r.roomFloor,
      tenantName: r.tenantName,
      tenantPhone: r.tenantPhone,
    }));
  }

  async updateInvoicePaymentStatus(
    invoiceId: number,
    paymentStatus: PaymentStatus
  ): Promise<InvoiceDto | null> {
    const db = getDb();
    const [updated] = await db
      .update(invoices)
      .set({
        paymentStatus,
        paidAt: paymentStatus === 'PAID' ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(invoices.id, invoiceId))
      .returning();

    return updated ? mapInvoice(updated) : null;
  }

  async findInvoiceByPhotoPath(photoPath: string): Promise<InvoiceDto | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(invoices)
      .where(
        or(eq(invoices.electricPhotoPath, photoPath), eq(invoices.waterPhotoPath, photoPath))
      )
      .limit(1);
    return row ? mapInvoice(row) : null;
  }
}
