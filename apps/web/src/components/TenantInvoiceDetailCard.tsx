'use client';

import { formatVnd, type InvoiceDto } from '@motel/shared';
import {
  CalendarBlank,
  CheckCircle,
  Clock,
  Drop,
  Image as ImageIcon,
  Lightning,
  PlusCircle,
  Sparkle,
  TrendDown,
  TrendUp,
  Wrench,
} from '@phosphor-icons/react';
import { getMeterPhotoUrl } from '@/lib/api-client';

function formatPaidDate(iso: string | null): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

interface TenantInvoiceDetailCardProps {
  invoice: InvoiceDto;
  previousInvoice: InvoiceDto | null;
  onZoomPhoto: (url: string) => void;
}

export function TenantInvoiceDetailCard({
  invoice,
  previousInvoice,
  onZoomPhoto,
}: TenantInvoiceDetailCardProps) {
  const isPaid = invoice.paymentStatus === 'PAID';
  const diffVnd = previousInvoice ? invoice.totalAmountVnd - previousInvoice.totalAmountVnd : null;

  return (
    <article className="rounded-2xl border border-teal-200/90 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-lg font-bold text-slate-900">
              <CalendarBlank size={20} className="text-teal-700" aria-hidden="true" />
              Hóa đơn tháng {invoice.billingMonth}
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                isPaid ? 'bg-teal-50 text-teal-800' : 'bg-rose-50 text-rose-800'
              }`}
            >
              {isPaid ? (
                <>
                  <CheckCircle size={14} weight="fill" aria-hidden="true" />
                  Đã đóng tiền
                </>
              ) : (
                <>
                  <Clock size={14} weight="fill" aria-hidden="true" />
                  Chưa đóng tiền
                </>
              )}
            </span>

            {invoice.invoiceType === 'INITIAL_MOVE_IN' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                <Sparkle size={13} weight="fill" aria-hidden="true" />
                Nhận phòng mới
              </span>
            )}
          </div>

          {isPaid && invoice.paidAt && (
            <p className="text-xs text-teal-700">
              Chủ trọ đã xác nhận thanh toán lúc {formatPaidDate(invoice.paidAt)}
            </p>
          )}
        </div>

        <div className="text-right">
          <span className="block text-xs text-slate-500">Tổng thanh toán</span>
          <span className="font-mono text-2xl font-bold text-teal-700 tabular-nums">
            {formatVnd(invoice.totalAmountVnd)}
          </span>
          {diffVnd !== null && diffVnd !== 0 && previousInvoice && (
            <p
              className={`mt-1 inline-flex items-center gap-1 text-xs font-medium ${
                diffVnd > 0 ? 'text-amber-700' : 'text-teal-700'
              }`}
            >
              {diffVnd > 0 ? (
                <TrendUp size={14} weight="bold" aria-hidden="true" />
              ) : (
                <TrendDown size={14} weight="bold" aria-hidden="true" />
              )}
              <span>
                {diffVnd > 0 ? '+' : ''}
                {formatVnd(diffVnd)} so với {previousInvoice.billingMonth}
              </span>
            </p>
          )}
        </div>
      </div>

      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-slate-50 p-3.5">
          <dt className="text-xs font-medium text-slate-500">Tiền phòng cơ bản</dt>
          <dd className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
            {formatVnd(invoice.roomRentVnd)}
          </dd>
        </div>

        <div className="rounded-xl bg-slate-50 p-3.5">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <Wrench size={14} aria-hidden="true" /> Tiền dịch vụ chung
          </dt>
          <dd className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
            {formatVnd(invoice.commonServiceFeeVnd)}
          </dd>
        </div>

        <div className="rounded-xl bg-amber-50/70 p-3.5">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-amber-900">
            <Lightning size={15} weight="duotone" aria-hidden="true" />
            Điện ({invoice.prevElectricIndex} → {invoice.currElectricIndex} = {invoice.electricUsage}{' '}
            kWh)
          </dt>
          <dd className="mt-1 flex items-baseline justify-between gap-2">
            <span className="font-mono text-base font-semibold text-slate-900 tabular-nums">
              {formatVnd(invoice.electricFeeVnd)}
            </span>
            <span className="font-mono text-[11px] text-amber-800">
              {formatVnd(invoice.electricUnitPriceVnd)}/kWh
            </span>
          </dd>
        </div>

        <div className="rounded-xl bg-sky-50/70 p-3.5">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-sky-900">
            <Drop size={15} weight="duotone" aria-hidden="true" />
            Nước ({invoice.prevWaterIndex} → {invoice.currWaterIndex} = {invoice.waterUsage} m³)
          </dt>
          <dd className="mt-1 flex items-baseline justify-between gap-2">
            <span className="font-mono text-base font-semibold text-slate-900 tabular-nums">
              {formatVnd(invoice.waterFeeVnd)}
            </span>
            <span className="font-mono text-[11px] text-sky-800">
              {formatVnd(invoice.waterUnitPriceVnd)}/m³
            </span>
          </dd>
        </div>
      </dl>

      {invoice.extraFeeVnd > 0 && (
        <div className="mt-3 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-xs text-amber-950">
          <span className="flex items-center gap-1.5 font-medium">
            <PlusCircle size={15} weight="fill" className="text-amber-700" aria-hidden="true" />
            Phụ thu{invoice.extraFeeNote ? `: ${invoice.extraFeeNote}` : ''}
          </span>
          <span className="font-mono font-bold tabular-nums">{formatVnd(invoice.extraFeeVnd)}</span>
        </div>
      )}

      {(invoice.electricPhotoPath || invoice.waterPhotoPath) && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <ImageIcon size={15} aria-hidden="true" />
            Ảnh chụp đồng hồ đối chứng (bấm để phóng to)
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {invoice.electricPhotoPath && (
              <button
                type="button"
                onClick={() => onZoomPhoto(getMeterPhotoUrl(invoice.electricPhotoPath!))}
                className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-left hover:border-teal-400"
              >
                <img
                  src={getMeterPhotoUrl(invoice.electricPhotoPath)}
                  alt={`Ảnh đồng hồ điện kỳ ${invoice.billingMonth}`}
                  loading="lazy"
                  decoding="async"
                  className="h-36 w-full object-cover"
                />
                <span className="block px-3 py-1.5 text-xs font-medium text-slate-700">
                  Đồng hồ Điện (chỉ số mới: {invoice.currElectricIndex})
                </span>
              </button>
            )}
            {invoice.waterPhotoPath && (
              <button
                type="button"
                onClick={() => onZoomPhoto(getMeterPhotoUrl(invoice.waterPhotoPath!))}
                className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-left hover:border-teal-400"
              >
                <img
                  src={getMeterPhotoUrl(invoice.waterPhotoPath)}
                  alt={`Ảnh đồng hồ nước kỳ ${invoice.billingMonth}`}
                  loading="lazy"
                  decoding="async"
                  className="h-36 w-full object-cover"
                />
                <span className="block px-3 py-1.5 text-xs font-medium text-slate-700">
                  Đồng hồ Nước (chỉ số mới: {invoice.currWaterIndex})
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
