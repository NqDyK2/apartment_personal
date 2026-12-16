'use client';

import {
  formatVnd,
  type MonthlyRevenueSummary,
  type RevenueInvoiceRow,
} from '@motel/shared';
import { CheckCircle, Clock, Receipt } from '@phosphor-icons/react';
import { useMemo, useState } from 'react';

interface RevenueMonthDetailTableProps {
  monthSummary: MonthlyRevenueSummary;
  invoices: RevenueInvoiceRow[];
}

export function RevenueMonthDetailTable({
  monthSummary,
  invoices,
}: RevenueMonthDetailTableProps) {
  const [floorFilter, setFloorFilter] = useState<number | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PAID' | 'UNPAID'>('ALL');

  const floors = useMemo(
    () => [...new Set(invoices.map((i) => i.roomFloor))].sort((a, b) => a - b),
    [invoices]
  );

  const filtered = useMemo(() => {
    return invoices.filter((inv) => {
      if (floorFilter !== 'ALL' && inv.roomFloor !== floorFilter) return false;
      if (statusFilter !== 'ALL' && inv.paymentStatus !== statusFilter) return false;
      return true;
    });
  }, [invoices, floorFilter, statusFilter]);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Receipt size={19} weight="duotone" className="text-teal-700" aria-hidden="true" />
            Chi tiết từng phòng — Kỳ {monthSummary.billingMonth}
          </h2>
          <p className="text-xs text-slate-500">
            Tổng phát sinh: <strong className="font-mono text-slate-900">{formatVnd(monthSummary.totalExpectedVnd)}</strong> · Đã thu:{' '}
            <strong className="font-mono text-teal-700">{formatVnd(monthSummary.totalCollectedVnd)}</strong> · Chưa thu:{' '}
            <strong className="font-mono text-rose-700">{formatVnd(monthSummary.totalUncollectedVnd)}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'PAID', 'UNPAID'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`h-8 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                statusFilter === st
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {st === 'ALL' ? 'Tất cả' : st === 'PAID' ? 'Đã thu' : 'Chưa thu'}
            </button>
          ))}
        </div>
      </div>

      {floors.length > 1 && (
        <div className="mb-4 flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFloorFilter('ALL')}
            className={`h-8 shrink-0 rounded-lg border px-3 text-xs font-semibold ${
              floorFilter === 'ALL'
                ? 'border-slate-800 bg-slate-800 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            Tất cả tầng ({invoices.length})
          </button>
          {floors.map((fl) => (
            <button
              key={fl}
              type="button"
              onClick={() => setFloorFilter(fl)}
              className={`h-8 shrink-0 rounded-lg border px-3 text-xs font-semibold ${
                floorFilter === fl
                  ? 'border-teal-700 bg-teal-50 text-teal-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              Tầng {fl}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
          Không có hóa đơn nào phát sinh trong kỳ {monthSummary.billingMonth} theo bộ lọc này.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-3 py-2.5">Phòng / Khách thuê</th>
                <th className="px-3 py-2.5 text-right">Tiền phòng</th>
                <th className="px-3 py-2.5 text-right">DV &amp; Phụ thu</th>
                <th className="px-3 py-2.5 text-right">Điện</th>
                <th className="px-3 py-2.5 text-right">Nước</th>
                <th className="px-3 py-2.5 text-right">Tổng cộng</th>
                <th className="px-3 py-2.5 text-center">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((inv) => {
                const isPaid = inv.paymentStatus === 'PAID';
                const serviceAndExtra = inv.commonServiceFeeVnd + inv.extraFeeVnd;
                return (
                  <tr key={inv.invoiceId} className="hover:bg-slate-50/70">
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-bold text-slate-900">
                          {inv.roomCode}
                        </span>
                        <span className="font-semibold text-slate-800">{inv.tenantName}</span>
                        {inv.tenancyStatus === 'ENDED' && (
                          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                            Khách cũ
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatVnd(inv.roomRentVnd)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatVnd(serviceAndExtra)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatVnd(inv.electricFeeVnd)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatVnd(inv.waterFeeVnd)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-bold tabular-nums text-slate-900">
                      {formatVnd(inv.totalAmountVnd)}
                    </td>
                    <td className="px-3 py-3 text-center">
                      {isPaid ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                          <CheckCircle size={13} weight="fill" aria-hidden="true" />
                          Đã thu
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                          <Clock size={13} weight="fill" aria-hidden="true" />
                          Chưa thu
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
