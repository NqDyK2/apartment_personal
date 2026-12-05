import type {
  BillingDraftResponse,
  InvoiceDto,
  LandlordInvoiceItem,
  OcrScanResult,
  PaymentStatus,
} from '@motel/shared';

export interface MeterOcrPort {
  scanMeterImage(filePath: string): Promise<OcrScanResult>;
}

export interface UpsertMonthlyInvoicePersistenceInput {
  roomId: number;
  tenancyId: number;
  billingMonth: string;
  roomRentVnd: number;
  commonServiceFeeVnd: number;
  extraFeeVnd: number;
  extraFeeNote: string;
  prevElectricIndex: number;
  currElectricIndex: number;
  electricUsage: number;
  electricUnitPriceVnd: number;
  electricFeeVnd: number;
  electricPhotoPath: string | null;
  prevWaterIndex: number;
  currWaterIndex: number;
  waterUsage: number;
  waterUnitPriceVnd: number;
  waterFeeVnd: number;
  waterPhotoPath: string | null;
  totalAmountVnd: number;
}

export interface BillingRepositoryPort {
  getBillingDraft(roomId: number, billingMonth: string): Promise<BillingDraftResponse | null>;
  upsertMonthlyInvoice(input: UpsertMonthlyInvoicePersistenceInput): Promise<InvoiceDto>;
  listMonthlyInvoicesForLandlord(billingMonth: string): Promise<LandlordInvoiceItem[]>;
  updateInvoicePaymentStatus(
    invoiceId: number,
    paymentStatus: PaymentStatus
  ): Promise<InvoiceDto | null>;
  findInvoiceByPhotoPath(photoPath: string): Promise<InvoiceDto | null>;
}
