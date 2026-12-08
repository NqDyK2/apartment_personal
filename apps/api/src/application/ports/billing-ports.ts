import type {
  BillingDraftResponse,
  InvoiceDto,
  LandlordInvoiceItem,
  MeterKind,
  OcrScanResult,
  PaymentStatus,
} from '@motel/shared';

export interface MeterOcrScanOptions {
  meterType?: MeterKind;
  previousIndex?: number | null;
}

export interface ElectricPanelScanInput {
  filePath: string;
  outputDir: string;
  relMonth: string;
  slotCount?: number;
  /** When the landlord already selected a floor in the UI, skip top-band floor OCR */
  skipFloorDetection?: boolean;
}

export interface ElectricPanelRawSlot {
  slotIndex: number;
  croppedPhotoPath: string;
  ocr: OcrScanResult;
}

export interface ElectricPanelRawScanResult {
  detectedFloor: number | null;
  slots: ElectricPanelRawSlot[];
}

export interface MeterOcrPort {
  scanMeterImage(filePath: string, options?: MeterOcrScanOptions): Promise<OcrScanResult>;
  scanElectricPanelImage?(input: ElectricPanelScanInput): Promise<ElectricPanelRawScanResult>;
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
