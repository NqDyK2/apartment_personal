import type {
  BillingDraftResponse,
  InvoiceDto,
  IssueMonthlyInvoiceInput,
  LandlordInvoiceItem,
  PaymentStatus,
} from '@motel/shared';
import { calculateSimpleMonthlyBill } from '../../domain/services/billing-formula';
import { ApplicationError } from '../errors/application-error';
import type { BillingRepositoryPort } from '../ports/billing-ports';

export class GetBillingDraftUseCase {
  constructor(private readonly billingRepo: BillingRepositoryPort) {}

  async execute(roomId: number, billingMonth: string): Promise<BillingDraftResponse> {
    const draft = await this.billingRepo.getBillingDraft(roomId, billingMonth);
    if (!draft) {
      throw new ApplicationError(
        'ROOM_NOT_OCCUPIED',
        `Phòng #${roomId} không tồn tại hoặc hiện chưa có người thuê để chốt hóa đơn.`,
        404
      );
    }
    return draft;
  }
}

export class IssueMonthlyInvoiceUseCase {
  constructor(private readonly billingRepo: BillingRepositoryPort) {}

  async execute(input: IssueMonthlyInvoiceInput): Promise<InvoiceDto> {
    const draft = await this.billingRepo.getBillingDraft(input.roomId, input.billingMonth);
    if (!draft) {
      throw new ApplicationError(
        'ROOM_NOT_OCCUPIED',
        `Phòng #${input.roomId} không tồn tại hoặc chưa có người thuê đang hoạt động.`,
        404
      );
    }

    const roomRentVnd = input.roomRentVnd ?? draft.roomRentVnd;
    const commonServiceFeeVnd = input.commonServiceFeeVnd ?? draft.commonServiceFeeVnd;
    const extraFeeVnd = input.extraFeeVnd ?? draft.extraFeeVnd;
    const extraFeeNote = input.extraFeeNote ?? draft.extraFeeNote;
    const electricUnitPriceVnd = input.electricUnitPriceVnd ?? draft.electricUnitPriceVnd;
    const waterUnitPriceVnd = input.waterUnitPriceVnd ?? draft.waterUnitPriceVnd;

    const calc = calculateSimpleMonthlyBill({
      roomRentVnd,
      commonServiceFeeVnd,
      extraFeeVnd,
      prevElectricIndex: input.prevElectricIndex,
      currElectricIndex: input.currElectricIndex,
      electricUnitPriceVnd,
      prevWaterIndex: input.prevWaterIndex,
      currWaterIndex: input.currWaterIndex,
      waterUnitPriceVnd,
    });

    return this.billingRepo.upsertMonthlyInvoice({
      roomId: draft.roomId,
      tenancyId: draft.tenancyId,
      billingMonth: input.billingMonth,
      roomRentVnd,
      commonServiceFeeVnd,
      extraFeeVnd,
      extraFeeNote,
      prevElectricIndex: input.prevElectricIndex,
      currElectricIndex: input.currElectricIndex,
      electricUsage: calc.electricUsage,
      electricUnitPriceVnd,
      electricFeeVnd: calc.electricFeeVnd,
      electricPhotoPath: input.electricPhotoPath ?? draft.existingInvoice?.electricPhotoPath ?? null,
      prevWaterIndex: input.prevWaterIndex,
      currWaterIndex: input.currWaterIndex,
      waterUsage: calc.waterUsage,
      waterUnitPriceVnd,
      waterFeeVnd: calc.waterFeeVnd,
      waterPhotoPath: input.waterPhotoPath ?? draft.existingInvoice?.waterPhotoPath ?? null,
      totalAmountVnd: calc.totalAmountVnd,
    });
  }
}

export class ListMonthlyInvoicesUseCase {
  constructor(private readonly billingRepo: BillingRepositoryPort) {}

  execute(billingMonth: string): Promise<LandlordInvoiceItem[]> {
    return this.billingRepo.listMonthlyInvoicesForLandlord(billingMonth);
  }
}

export class UpdateInvoicePaymentStatusUseCase {
  constructor(private readonly billingRepo: BillingRepositoryPort) {}

  async execute(invoiceId: number, paymentStatus: PaymentStatus): Promise<InvoiceDto> {
    const updated = await this.billingRepo.updateInvoicePaymentStatus(invoiceId, paymentStatus);
    if (!updated) {
      throw new ApplicationError('INVOICE_NOT_FOUND', `Không tìm thấy hóa đơn #${invoiceId}.`, 404);
    }
    return updated;
  }
}
