'use client';

import { formatVnd, type LandlordInvoiceItem, type RoomDto } from '@motel/shared';
import { CheckCircle, Clock } from '@phosphor-icons/react';

interface BillingRoomRowProps {
  room: RoomDto;
  invoice: LandlordInvoiceItem | undefined;
  billingMonth: string;
  togglingId: number | null;
  onOpenBilling: (roomId: number) => void;
  onTogglePaid: (inv: LandlordInvoiceItem) => void;
}

export function BillingRoomRow({
  room,
  invoice,
  billingMonth,
  togglingId,
  onOpenBilling,
  onTogglePaid,
}: BillingRoomRowProps) {
  const isPaid = invoice?.paymentStatus === 'PAID';

  return (
    <article className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="min-w-[220px] flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-900">
            {room.code}
          </span>
          <span className="text-sm font-bold text-slate-900">{room.activeTenancy?.tenantName}</span>
          {invoice ? (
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
          ) : (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
              Chưa chốt điện nước
            </span>
          )}
        </div>

        {invoice ? (
          <p className="mt-1.5 text-xs text-slate-600">
            Phòng {formatVnd(invoice.roomRentVnd)} + DV {formatVnd(invoice.commonServiceFeeVnd)}
            {invoice.extraFeeVnd > 0 ? ` + Phụ thu ${formatVnd(invoice.extraFeeVnd)}` : ''} + Điện{' '}
            {invoice.electricUsage} kWh ({formatVnd(invoice.electricFeeVnd)}) + Nước{' '}
            {invoice.waterUsage} m³ ({formatVnd(invoice.waterFeeVnd)})
          </p>
        ) : (
          <p className="mt-1.5 text-xs text-slate-500">
            Bấm &ldquo;Chốt hóa đơn&rdquo; để nhập/upload ảnh điện nước cho kỳ {billingMonth}.
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {invoice && (
          <div className="text-right">
            <span className="block text-[11px] text-slate-500">Tổng kỳ {billingMonth}</span>
            <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
              {formatVnd(invoice.totalAmountVnd)}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => onOpenBilling(room.id)}
          className="h-10 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          {invoice ? 'Sửa / Xem chốt số' : 'Chốt hóa đơn'}
        </button>

        {invoice && (
          <button
            type="button"
            disabled={togglingId === invoice.id}
            onClick={() => onTogglePaid(invoice)}
            className={`h-10 rounded-xl px-3.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
              isPaid
                ? 'border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100'
                : 'bg-teal-700 text-white hover:bg-teal-800'
            }`}
          >
            {togglingId === invoice.id
              ? 'Đang cập nhật...'
              : isPaid
                ? 'Hoàn chưa đóng'
                : 'Đánh dấu đã đóng tiền'}
          </button>
        )}
      </div>
    </article>
  );
}
