'use client';

import { formatVnd, type AnnualRevenueAnalyticsResponse } from '@motel/shared';
import { CalendarBlank, WarningCircle } from '@phosphor-icons/react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiClientError, fetchAnnualRevenueAnalytics } from '@/lib/api-client';
import { RevenueMonthDetailTable } from './RevenueMonthDetailTable';
import { RevenueMonthlyChart } from './RevenueMonthlyChart';
import { SelectDropdown } from './ui/SelectDropdown';

interface LandlordAnalyticsViewProps {
  initialData: AnnualRevenueAnalyticsResponse | null;
}

function pickDefaultMonth(data: AnnualRevenueAnalyticsResponse | null): string {
  if (!data) return new Date().toISOString().slice(0, 7);
  const currentMonth = new Date().toISOString().slice(0, 7);
  if (currentMonth.startsWith(`${data.year}-`)) {
    return currentMonth;
  }
  const latestWithData = [...data.months].reverse().find((m) => m.invoiceCount > 0);
  return latestWithData?.billingMonth ?? `${data.year}-12`;
}

export function LandlordAnalyticsView({ initialData }: LandlordAnalyticsViewProps) {
  const router = useRouter();
  const [data, setData] = useState<AnnualRevenueAnalyticsResponse | null>(initialData);
  const [selectedYear, setSelectedYear] = useState<number>(
    initialData?.year ?? new Date().getFullYear()
  );
  const [selectedMonth, setSelectedMonth] = useState<string>(() => pickDefaultMonth(initialData));
  const [loading, setLoading] = useState(initialData === null);
  const [switchingYear, setSwitchingYear] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const skipFirstFetchRef = useRef(initialData !== null);

  const loadYear = useCallback(
    async (year: number) => {
      setErrorMsg(null);
      setSwitchingYear(true);
      try {
        const res = await fetchAnnualRevenueAnalytics(year);
        setData(res);
        setSelectedMonth(pickDefaultMonth(res));
      } catch (err) {
        if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
          router.replace('/landlord/login');
          return;
        }
        setErrorMsg(
          err instanceof ApiClientError
            ? err.message
            : 'Không thể tải báo cáo thống kê doanh thu.'
        );
      } finally {
        setLoading(false);
        setSwitchingYear(false);
      }
    },
    [router]
  );

  useEffect(() => {
    if (skipFirstFetchRef.current) {
      skipFirstFetchRef.current = false;
      return;
    }
    void loadYear(selectedYear);
  }, [selectedYear, loadYear]);

  const yearOptions = useMemo(() => {
    const years = data?.availableYears ?? [selectedYear];
    return years.map((y) => ({ value: String(y), label: `Năm ${y}` }));
  }, [data, selectedYear]);

  const activeMonthSummary = useMemo(() => {
    if (!data) return null;
    return (
      data.months.find((m) => m.billingMonth === selectedMonth) ??
      data.months[data.months.length - 1] ??
      null
    );
  }, [data, selectedMonth]);

  const monthInvoices = useMemo(() => {
    if (!data || !activeMonthSummary) return [];
    return data.invoices.filter((inv) => inv.billingMonth === activeMonthSummary.billingMonth);
  }, [data, activeMonthSummary]);

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-600">
        Đang tải báo cáo thống kê doanh thu...
      </div>
    );
  }

  return (
    <div>
      {errorMsg && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Year Picker & Annual KPIs */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Tổng kết doanh thu toàn khu trọ — Năm {selectedYear}
          </h2>
          <p className="text-xs text-slate-500">
            Tính đầy đủ tất cả hóa đơn của cả khách đang ở lẫn khách cũ đã chuyển đi trong năm.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <CalendarBlank size={16} className="text-slate-500" aria-hidden="true" />
          <div className="w-36">
            <SelectDropdown
              value={String(selectedYear)}
              options={yearOptions}
              onChange={(val) => setSelectedYear(Number(val))}
              ariaLabel="Chọn năm thống kê"
            />
          </div>
          {switchingYear && (
            <span className="text-xs font-medium text-teal-700">Đang cập nhật...</span>
          )}
        </div>
      </div>

      {data && (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <span className="text-xs font-medium text-slate-500">Tổng phát sinh năm {data.year}</span>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                {formatVnd(data.summary.totalExpectedVnd)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <span className="text-xs font-medium text-slate-500">Đã thực thu</span>
              <p className="mt-1 font-mono text-xl font-bold text-teal-700 tabular-nums">
                {formatVnd(data.summary.totalCollectedVnd)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <span className="text-xs font-medium text-slate-500">Còn chưa thu</span>
              <p className="mt-1 font-mono text-xl font-bold text-rose-700 tabular-nums">
                {formatVnd(data.summary.totalUncollectedVnd)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <span className="text-xs font-medium text-slate-500">Tỷ lệ thu / Hóa đơn</span>
              <p className="mt-1 font-mono text-xl font-bold text-sky-700 tabular-nums">
                {data.summary.collectionRatePct}%{' '}
                <span className="text-xs font-medium text-slate-500">
                  ({data.summary.paidCount}/{data.summary.invoiceCount})
                </span>
              </p>
            </div>
          </div>

          {/* 5-Component Annual Breakdown Strip */}
          <div className="mb-6 grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-5">
            <div>
              <span className="block text-[11px] font-medium text-slate-500">Tiền phòng</span>
              <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                {formatVnd(data.summary.roomRentVnd)}
              </span>
            </div>
            <div>
              <span className="block text-[11px] font-medium text-slate-500">Dịch vụ chung</span>
              <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                {formatVnd(data.summary.commonServiceFeeVnd)}
              </span>
            </div>
            <div>
              <span className="block text-[11px] font-medium text-slate-500">Phụ thu</span>
              <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                {formatVnd(data.summary.extraFeeVnd)}
              </span>
            </div>
            <div>
              <span className="block text-[11px] font-medium text-slate-500">Tiền điện</span>
              <span className="font-mono text-sm font-bold text-amber-800 tabular-nums">
                {formatVnd(data.summary.electricFeeVnd)}
              </span>
            </div>
            <div>
              <span className="block text-[11px] font-medium text-slate-500">Tiền nước</span>
              <span className="font-mono text-sm font-bold text-sky-800 tabular-nums">
                {formatVnd(data.summary.waterFeeVnd)}
              </span>
            </div>
          </div>

          <RevenueMonthlyChart
            year={data.year}
            months={data.months}
            selectedMonth={activeMonthSummary?.billingMonth ?? selectedMonth}
            onSelectMonth={setSelectedMonth}
          />

          {activeMonthSummary && (
            <RevenueMonthDetailTable
              monthSummary={activeMonthSummary}
              invoices={monthInvoices}
            />
          )}
        </>
      )}
    </div>
  );
}
