'use client';

import { formatVnd, type MonthlyRevenueSummary } from '@motel/shared';
import { ChartBar } from '@phosphor-icons/react';

interface RevenueMonthlyChartProps {
  year: number;
  months: MonthlyRevenueSummary[];
  selectedMonth: string;
  onSelectMonth: (billingMonth: string) => void;
}

function formatCompactMillions(vnd: number): string {
  if (vnd <= 0) return '0';
  if (vnd >= 1_000_000) {
    const tr = vnd / 1_000_000;
    return `${tr % 1 === 0 ? tr.toFixed(0) : tr.toFixed(1)}tr`;
  }
  return `${Math.round(vnd / 1000)}k`;
}

export function RevenueMonthlyChart({
  year,
  months,
  selectedMonth,
  onSelectMonth,
}: RevenueMonthlyChartProps) {
  const maxExpected = Math.max(1, ...months.map((m) => m.totalExpectedVnd));

  return (
    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <ChartBar size={19} weight="duotone" className="text-teal-700" aria-hidden="true" />
            Biểu đồ Doanh thu 12 tháng — Năm {year}
          </h2>
          <p className="text-xs text-slate-500">
            Bấm vào từng cột tháng để xem bảng chi tiết các phòng bên dưới.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs bg-teal-600" />
            Đã thực thu
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs bg-rose-300" />
            Chưa thu
          </span>
        </div>
      </div>

      {/* Interactive 12-Month Stacked Bar Chart */}
      <div className="overflow-x-auto pb-2">
        <div className="grid min-w-[640px] grid-cols-12 items-end gap-2 pt-4">
          {months.map((m) => {
            const isSelected = m.billingMonth === selectedMonth;
            const totalPct =
              m.totalExpectedVnd > 0
                ? Math.max(6, Math.round((m.totalExpectedVnd / maxExpected) * 100))
                : 0;
            const collectedSharePct =
              m.totalExpectedVnd > 0
                ? Math.round((m.totalCollectedVnd / m.totalExpectedVnd) * 100)
                : 0;
            const uncollectedSharePct = Math.max(0, 100 - collectedSharePct);

            return (
              <button
                key={m.billingMonth}
                type="button"
                onClick={() => onSelectMonth(m.billingMonth)}
                title={`Tháng ${m.month}/${year}: Tổng ${formatVnd(m.totalExpectedVnd)} (Đã thu ${formatVnd(m.totalCollectedVnd)})`}
                className={`group flex flex-col items-center rounded-xl p-1.5 transition-colors ${
                  isSelected
                    ? 'bg-teal-50 ring-2 ring-teal-600/60'
                    : 'hover:bg-slate-50'
                }`}
              >
                <span className="mb-1.5 font-mono text-[10px] font-semibold text-slate-600 tabular-nums">
                  {formatCompactMillions(m.totalExpectedVnd)}
                </span>

                <div className="flex h-40 w-full max-w-[38px] items-end rounded-t-lg bg-slate-100/80 p-0.5">
                  {totalPct > 0 ? (
                    <div
                      style={{ height: `${totalPct}%` }}
                      className="flex w-full flex-col justify-end overflow-hidden rounded-t-md"
                    >
                      {uncollectedSharePct > 0 && (
                        <div
                          style={{ height: `${uncollectedSharePct}%` }}
                          className="w-full bg-rose-300 transition-colors group-hover:bg-rose-400"
                        />
                      )}
                      {collectedSharePct > 0 && (
                        <div
                          style={{ height: `${collectedSharePct}%` }}
                          className={`w-full transition-colors ${
                            isSelected
                              ? 'bg-teal-700'
                              : 'bg-teal-600 group-hover:bg-teal-700'
                          }`}
                        />
                      )}
                    </div>
                  ) : (
                    <div className="h-0.5 w-full rounded bg-slate-200" />
                  )}
                </div>

                <span
                  className={`mt-2 text-xs font-bold ${
                    isSelected ? 'text-teal-800' : 'text-slate-700'
                  }`}
                >
                  T{m.month}
                </span>
                <span className="text-[10px] text-slate-400 tabular-nums">
                  {m.invoiceCount > 0 ? `${m.invoiceCount} HĐ` : '—'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
