import { z } from 'zod';
import { NonNegativeVndSchema } from '../money';
import { BillingMonthSchema, InvoiceDtoSchema } from './rooms';

export const PaymentStatusSchema = z.enum(['UNPAID', 'PAID']);
export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;

export const MeterKindSchema = z.enum(['ELECTRIC', 'WATER']);
export type MeterKind = z.infer<typeof MeterKindSchema>;

export const OcrScanResultSchema = z.object({
  recognizedIndex: z.number().int().min(0).nullable(),
  rawText: z.string(),
  confidence: z.number().min(0).max(1),
  engine: z.string(),
  candidates: z.array(z.number().int().min(0)).optional(),
  processingMs: z.number().int().min(0).optional(),
  note: z.string().optional(),
});
export type OcrScanResult = z.infer<typeof OcrScanResultSchema>;

export const UploadMeterPhotoResponseSchema = z.object({
  photoPath: z.string(),
  photoUrl: z.string(),
  ocr: OcrScanResultSchema,
});
export type UploadMeterPhotoResponse = z.infer<typeof UploadMeterPhotoResponseSchema>;

export const ElectricPanelSlotResultSchema = z.object({
  slotIndex: z.number().int().min(1).max(3),
  suggestedRoomId: z.number().int().positive().nullable(),
  suggestedRoomCode: z.string().nullable(),
  croppedPhotoPath: z.string(),
  croppedPhotoUrl: z.string(),
  ocr: OcrScanResultSchema,
});
export type ElectricPanelSlotResult = z.infer<typeof ElectricPanelSlotResultSchema>;

export const UploadElectricPanelResponseSchema = z.object({
  panelPhotoPath: z.string(),
  panelPhotoUrl: z.string(),
  detectedFloor: z.number().int().min(1).max(9).nullable(),
  slots: z.array(ElectricPanelSlotResultSchema),
});
export type UploadElectricPanelResponse = z.infer<typeof UploadElectricPanelResponseSchema>;

export const IssueMonthlyInvoiceSchema = z.object({
  roomId: z.coerce.number().int().positive('Mã phòng không hợp lệ.'),
  billingMonth: BillingMonthSchema,
  prevElectricIndex: z.coerce.number().int().min(0),
  currElectricIndex: z.coerce.number().int().min(0),
  electricPhotoPath: z.string().nullable().optional().default(null),
  prevWaterIndex: z.coerce.number().int().min(0),
  currWaterIndex: z.coerce.number().int().min(0),
  waterPhotoPath: z.string().nullable().optional().default(null),
  // Optional overrides for the current billing cycle (defaults to room's configured fees)
  roomRentVnd: NonNegativeVndSchema.optional(),
  commonServiceFeeVnd: NonNegativeVndSchema.optional(),
  extraFeeVnd: NonNegativeVndSchema.optional(),
  extraFeeNote: z.string().trim().max(300).optional(),
  electricUnitPriceVnd: NonNegativeVndSchema.optional(),
  waterUnitPriceVnd: NonNegativeVndSchema.optional(),
});
export type IssueMonthlyInvoiceInput = z.infer<typeof IssueMonthlyInvoiceSchema>;

export const UpdateInvoicePaymentStatusSchema = z.object({
  paymentStatus: PaymentStatusSchema,
});
export type UpdateInvoicePaymentStatusInput = z.infer<typeof UpdateInvoicePaymentStatusSchema>;

export const LandlordInvoiceItemSchema = InvoiceDtoSchema.extend({
  roomCode: z.string(),
  roomName: z.string(),
  roomFloor: z.number().int().min(1),
  tenantName: z.string(),
  tenantPhone: z.string(),
});
export type LandlordInvoiceItem = z.infer<typeof LandlordInvoiceItemSchema>;

export const BillingDraftResponseSchema = z.object({
  roomId: z.number().int().positive(),
  roomCode: z.string(),
  roomName: z.string(),
  utilityGroupCode: z.string().nullable(),
  tenancyId: z.number().int().positive(),
  tenantName: z.string(),
  billingMonth: BillingMonthSchema,
  suggestedPrevElectricIndex: z.number().int().min(0),
  suggestedPrevWaterIndex: z.number().int().min(0),
  roomRentVnd: NonNegativeVndSchema,
  commonServiceFeeVnd: NonNegativeVndSchema,
  extraFeeVnd: NonNegativeVndSchema,
  extraFeeNote: z.string(),
  electricUnitPriceVnd: NonNegativeVndSchema,
  waterUnitPriceVnd: NonNegativeVndSchema,
  existingInvoice: InvoiceDtoSchema.nullable(),
});
export type BillingDraftResponse = z.infer<typeof BillingDraftResponseSchema>;

export const Cluster702SplitRequestSchema = z.object({
  prevKitchenElectricIndex: z.coerce.number().int().min(0),
  currKitchenElectricIndex: z.coerce.number().int().min(0),
  electricUnitPriceVnd: NonNegativeVndSchema,
  prevSharedWaterIndex: z.coerce.number().int().min(0),
  currSharedWaterIndex: z.coerce.number().int().min(0),
  waterUnitPriceVnd: NonNegativeVndSchema,
  activeRoomCount: z.coerce.number().int().min(1).max(2).default(2),
  singleOccupantMode: z.enum(['FULL', 'HALF']).default('FULL'),
});
export type Cluster702SplitRequest = z.infer<typeof Cluster702SplitRequestSchema>;

export const Cluster702SplitResponseSchema = z.object({
  kitchenElectricUsage: z.number().int().min(0),
  kitchenElectricTotalVnd: NonNegativeVndSchema,
  sharedWaterUsage: z.number().int().min(0),
  sharedWaterTotalVnd: NonNegativeVndSchema,
  totalSharedVnd: NonNegativeVndSchema,
  roomSharesVnd: z.array(NonNegativeVndSchema),
  breakdownNote: z.string(),
});
export type Cluster702SplitResponse = z.infer<typeof Cluster702SplitResponseSchema>;
