import type {
  ActiveTenancySummary,
  CoTenantDto,
  InvoiceDto,
  RoomDto,
} from '@motel/shared';
import type { invoices, rooms, tenancies } from './schema';

export function mapTenancy(
  row: typeof tenancies.$inferSelect,
  coTenants: CoTenantDto[] = []
): ActiveTenancySummary {
  return {
    id: row.id,
    tenantName: row.tenantName,
    tenantPhone: row.tenantPhone,
    tenantNote: row.tenantNote,
    initialElectricIndex: row.initialElectricIndex,
    initialWaterIndex: row.initialWaterIndex,
    startDate: row.startDate.toISOString(),
    coTenants,
  };
}

export function mapRoom(
  row: typeof rooms.$inferSelect,
  activeTenancy: typeof tenancies.$inferSelect | null,
  coTenants: CoTenantDto[] = []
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
    activeTenancy: activeTenancy ? mapTenancy(activeTenancy, coTenants) : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapInvoice(row: typeof invoices.$inferSelect): InvoiceDto {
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
