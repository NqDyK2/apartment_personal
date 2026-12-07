import { z } from 'zod';
import { NonNegativeVndSchema, VndAmountSchema } from '../money';

export const RoomStatusSchema = z.enum(['AVAILABLE', 'OCCUPIED']);
export type RoomStatus = z.infer<typeof RoomStatusSchema>;

export const BillingMonthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Kỳ hóa đơn phải có định dạng YYYY-MM (ví dụ: 2026-12).');

export const DEFAULT_COMMON_SERVICE_FEE_VND = 300_000;

export const CreateRoomSchema = z.object({
  code: z.string().trim().min(1, 'Mã phòng không được để trống.').max(30),
  name: z.string().trim().min(1, 'Tên phòng không được để trống.').max(100),
  floor: z.coerce.number().int().min(1, 'Tầng phải từ 1 trở lên.').max(30).default(1),
  utilityGroupCode: z.string().trim().max(30).nullable().optional().default(null),
  baseRentVnd: NonNegativeVndSchema,
  electricUnitPriceVnd: NonNegativeVndSchema,
  waterUnitPriceVnd: NonNegativeVndSchema,
  commonServiceFeeVnd: NonNegativeVndSchema.default(DEFAULT_COMMON_SERVICE_FEE_VND),
  extraFeeVnd: NonNegativeVndSchema.default(0),
  extraFeeNote: z.string().trim().max(300).optional().default(''),
});
export type CreateRoomInput = z.infer<typeof CreateRoomSchema>;

export const UpdateRoomSchema = CreateRoomSchema.partial().refine(
  (val) => Object.keys(val).length > 0,
  'Cần ít nhất một trường để cập nhật thông tin phòng.'
);
export type UpdateRoomInput = z.infer<typeof UpdateRoomSchema>;

export const BulkPriceScopeSchema = z.enum(['ALL', 'FLOOR', 'SELECTED']);
export type BulkPriceScope = z.infer<typeof BulkPriceScopeSchema>;

export const BulkUpdateRoomPricesSchema = z
  .object({
    scope: BulkPriceScopeSchema,
    floor: z.coerce.number().int().min(1).max(30).optional(),
    roomIds: z.array(z.coerce.number().int().positive()).optional(),
    baseRentVnd: NonNegativeVndSchema.optional(),
    electricUnitPriceVnd: NonNegativeVndSchema.optional(),
    waterUnitPriceVnd: NonNegativeVndSchema.optional(),
    commonServiceFeeVnd: NonNegativeVndSchema.optional(),
    extraFeeVnd: NonNegativeVndSchema.optional(),
    extraFeeNote: z.string().trim().max(300).optional(),
  })
  .refine(
    (val) =>
      val.baseRentVnd !== undefined ||
      val.electricUnitPriceVnd !== undefined ||
      val.waterUnitPriceVnd !== undefined ||
      val.commonServiceFeeVnd !== undefined ||
      val.extraFeeVnd !== undefined ||
      val.extraFeeNote !== undefined,
    { message: 'Vui lòng nhập ít nhất một khoản giá cần cập nhật.' }
  )
  .refine((val) => val.scope !== 'FLOOR' || val.floor !== undefined, {
    message: 'Vui lòng chọn tầng cần áp dụng.',
  })
  .refine(
    (val) => val.scope !== 'SELECTED' || (Array.isArray(val.roomIds) && val.roomIds.length > 0),
    { message: 'Vui lòng chọn ít nhất 01 phòng để áp dụng.' }
  );
export type BulkUpdateRoomPricesInput = z.infer<typeof BulkUpdateRoomPricesSchema>;

export const AssignNewTenantSchema = z.object({
  tenantName: z.string().trim().min(1, 'Vui lòng nhập họ tên người thuê.').max(120),
  tenantPhone: z.string().trim().min(9, 'Số điện thoại phải có từ 9 đến 11 chữ số.').max(20),
  tenantNote: z.string().trim().max(500).optional().default(''),
  initialElectricIndex: z.number().int('Chỉ số điện phải là số nguyên.').min(0, 'Chỉ số điện không được âm.'),
  initialWaterIndex: z.number().int('Chỉ số nước phải là số nguyên.').min(0, 'Chỉ số nước không được âm.'),
  billingMonth: BillingMonthSchema.optional(),
});
export type AssignNewTenantInput = z.infer<typeof AssignNewTenantSchema>;

export const CoTenantDtoSchema = z.object({
  id: z.number().int().positive(),
  tenancyId: z.number().int().positive(),
  fullName: z.string(),
  phone: z.string(),
  createdAt: z.string(),
});
export type CoTenantDto = z.infer<typeof CoTenantDtoSchema>;

export const AddCoTenantSchema = z.object({
  fullName: z.string().trim().min(1, 'Vui lòng nhập họ tên người ở cùng.').max(120),
  phone: z.string().trim().min(9, 'Số điện thoại phải có từ 9 đến 11 chữ số.').max(20),
});
export type AddCoTenantInput = z.infer<typeof AddCoTenantSchema>;

export const ActiveTenancySummarySchema = z.object({
  id: z.number().int().positive(),
  tenantName: z.string(),
  tenantPhone: z.string(),
  tenantNote: z.string(),
  initialElectricIndex: z.number().int().min(0),
  initialWaterIndex: z.number().int().min(0),
  startDate: z.string(),
  coTenants: z.array(CoTenantDtoSchema).default([]),
});
export type ActiveTenancySummary = z.infer<typeof ActiveTenancySummarySchema>;

export const RoomDtoSchema = z.object({
  id: z.number().int().positive(),
  code: z.string(),
  name: z.string(),
  floor: z.number().int().min(1),
  utilityGroupCode: z.string().nullable(),
  baseRentVnd: VndAmountSchema,
  electricUnitPriceVnd: NonNegativeVndSchema,
  waterUnitPriceVnd: NonNegativeVndSchema,
  commonServiceFeeVnd: NonNegativeVndSchema,
  extraFeeVnd: NonNegativeVndSchema,
  extraFeeNote: z.string(),
  status: RoomStatusSchema,
  activeTenancy: ActiveTenancySummarySchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type RoomDto = z.infer<typeof RoomDtoSchema>;

export const InvoiceTypeSchema = z.enum(['INITIAL_MOVE_IN', 'MONTHLY_CYCLE']);
export type InvoiceType = z.infer<typeof InvoiceTypeSchema>;

export const InvoiceDtoSchema = z.object({
  id: z.number().int().positive(),
  roomId: z.number().int().positive(),
  tenancyId: z.number().int().positive(),
  billingMonth: BillingMonthSchema,
  invoiceType: InvoiceTypeSchema,
  roomRentVnd: NonNegativeVndSchema,
  commonServiceFeeVnd: NonNegativeVndSchema,
  extraFeeVnd: NonNegativeVndSchema,
  extraFeeNote: z.string(),
  prevElectricIndex: z.number().int().min(0),
  currElectricIndex: z.number().int().min(0),
  electricUsage: z.number().int().min(0),
  electricUnitPriceVnd: NonNegativeVndSchema,
  electricFeeVnd: NonNegativeVndSchema,
  electricPhotoPath: z.string().nullable(),
  prevWaterIndex: z.number().int().min(0),
  currWaterIndex: z.number().int().min(0),
  waterUsage: z.number().int().min(0),
  waterUnitPriceVnd: NonNegativeVndSchema,
  waterFeeVnd: NonNegativeVndSchema,
  waterPhotoPath: z.string().nullable(),
  totalAmountVnd: NonNegativeVndSchema,
  paymentStatus: z.enum(['UNPAID', 'PAID']),
  paidAt: z.string().nullable(),
  createdAt: z.string(),
});
export type InvoiceDto = z.infer<typeof InvoiceDtoSchema>;

export const AssignTenantResultSchema = z.object({
  room: RoomDtoSchema,
  initialInvoice: InvoiceDtoSchema,
  endedPreviousTenancyId: z.number().int().positive().nullable(),
});
export type AssignTenantResult = z.infer<typeof AssignTenantResultSchema>;
