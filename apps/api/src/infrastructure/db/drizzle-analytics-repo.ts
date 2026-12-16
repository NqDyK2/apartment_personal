import type { RevenueInvoiceRow } from '@motel/shared';
import { asc, eq, like, sql } from 'drizzle-orm';
import type { AnalyticsRepositoryPort } from '../../application/ports/analytics-ports';
import { getDb } from './client';
import { invoices, rooms, tenancies } from './schema';

/**
 * Drizzle implementation of AnalyticsRepositoryPort.
 * Intentionally includes BOTH ACTIVE and ENDED tenancies for historical revenue completeness.
 */
export class DrizzleAnalyticsRepository implements AnalyticsRepositoryPort {
  async listInvoicesForYear(year: number): Promise<RevenueInvoiceRow[]> {
    const db = getDb();
    const rows = await db
      .select({
        invoiceId: invoices.id,
        roomId: invoices.roomId,
        roomCode: rooms.code,
        roomName: rooms.name,
        roomFloor: rooms.floor,
        tenancyId: invoices.tenancyId,
        tenantName: tenancies.tenantName,
        tenancyStatus: tenancies.status,
        billingMonth: invoices.billingMonth,
        invoiceType: invoices.invoiceType,
        roomRentVnd: invoices.roomRentVnd,
        commonServiceFeeVnd: invoices.commonServiceFeeVnd,
        extraFeeVnd: invoices.extraFeeVnd,
        electricFeeVnd: invoices.electricFeeVnd,
        waterFeeVnd: invoices.waterFeeVnd,
        totalAmountVnd: invoices.totalAmountVnd,
        paymentStatus: invoices.paymentStatus,
      })
      .from(invoices)
      .innerJoin(rooms, eq(invoices.roomId, rooms.id))
      .innerJoin(tenancies, eq(invoices.tenancyId, tenancies.id))
      .where(like(invoices.billingMonth, `${year}-%`))
      .orderBy(asc(invoices.billingMonth), asc(rooms.floor), asc(rooms.code), asc(invoices.id));

    return rows.map((row) => ({
      invoiceId: row.invoiceId,
      roomId: row.roomId,
      roomCode: row.roomCode,
      roomName: row.roomName,
      roomFloor: row.roomFloor,
      tenancyId: row.tenancyId,
      tenantName: row.tenantName,
      tenancyStatus: row.tenancyStatus === 'ENDED' ? 'ENDED' : 'ACTIVE',
      billingMonth: row.billingMonth,
      invoiceType:
        row.invoiceType === 'INITIAL_MOVE_IN' ? 'INITIAL_MOVE_IN' : 'MONTHLY_CYCLE',
      roomRentVnd: Number(row.roomRentVnd),
      commonServiceFeeVnd: Number(row.commonServiceFeeVnd),
      extraFeeVnd: Number(row.extraFeeVnd),
      electricFeeVnd: Number(row.electricFeeVnd),
      waterFeeVnd: Number(row.waterFeeVnd),
      totalAmountVnd: Number(row.totalAmountVnd),
      paymentStatus: row.paymentStatus === 'PAID' ? 'PAID' : 'UNPAID',
    }));
  }

  async listAvailableBillingYears(): Promise<number[]> {
    const db = getDb();
    const rows = await db
      .selectDistinct({
        yearText: sql<string>`substring(${invoices.billingMonth} from 1 for 4)`,
      })
      .from(invoices);

    return rows
      .map((r) => Number.parseInt(r.yearText, 10))
      .filter((y) => Number.isInteger(y) && y >= 2000 && y <= 2100)
      .sort((a, b) => b - a);
  }
}
