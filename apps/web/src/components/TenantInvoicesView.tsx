'use client';

import { type AuthSession, type InvoiceDto } from '@motel/shared';
import {
  CalendarBlank,
  CheckCircle,
  Clock,
  DoorOpen,
  SignOut,
  Users,
  X,
} from '@phosphor-icons/react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { fetchTenantInvoices, logoutSession } from '@/lib/api-client';
import { CoTenantsModal } from './CoTenantsModal';
import { TenantInvoiceDetailCard } from './TenantInvoiceDetailCard';
import { SelectDropdown } from './ui/SelectDropdown';

function formatShortVnd(amount: number): string {
  if (amount >= 1_000_000) {
    const tr = (amount / 1_000_000).toFixed(2).replace(/\.?0+$/, '');
    return `${tr}tr`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return String(amount);
}

interface TenantInvoicesViewProps {
  initialSession?: Extract<AuthSession, { role: 'TENANT' }> | null;
  initialInvoices?: InvoiceDto[] | null;
}

export function TenantInvoicesView({
  initialSession = null,
  initialInvoices = null,
}: TenantInvoicesViewProps) {
  const router = useRouter();
  const initialSorted = useMemo(
    () =>
      initialInvoices
        ? [...initialInvoices].sort((a, b) => b.billingMonth.localeCompare(a.billingMonth))
        : [],
    [initialInvoices]
  );

  const [session, setSession] = useState<Extract<AuthSession, { role: 'TENANT' }> | null>(
    initialSession
  );
  const [invoices, setInvoices] = useState<InvoiceDto[]>(initialSorted);
  const [loading, setLoading] = useState(!initialSession);
  const [selectedYear, setSelectedYear] = useState<string>(
    initialSorted[0] ? initialSorted[0].billingMonth.slice(0, 4) : ''
  );
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<number | null>(
    initialSorted[0] ? initialSorted[0].id : null
  );
  const [zoomPhotoUrl, setZoomPhotoUrl] = useState<string | null>(null);
  const [coTenantsOpen, setCoTenantsOpen] = useState(false);

  useEffect(() => {
    if (initialSession) return;
    let active = true;
    fetchTenantInvoices()
      .then((data) => {
        if (!active) return;
        const sorted = [...data.invoices].sort((a, b) =>
          b.billingMonth.localeCompare(a.billingMonth)
        );
        setSession(data.session);
        setInvoices(sorted);
        if (sorted[0]) {
          setSelectedYear(sorted[0].billingMonth.slice(0, 4));
          setSelectedInvoiceId(sorted[0].id);
        }
      })
      .catch(() => {
        if (active) router.replace('/');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router, initialSession]);

  const years = useMemo(() => {
    const set = new Set<string>();
    for (const inv of invoices) set.add(inv.billingMonth.slice(0, 4));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [invoices]);

  const yearInvoicesDesc = useMemo(() => {
    return invoices
      .filter((inv) => inv.billingMonth.startsWith(`${selectedYear}-`))
      .sort((a, b) => b.billingMonth.localeCompare(a.billingMonth));
  }, [invoices, selectedYear]);

  const selectedInvoice = useMemo(() => {
    return (
      invoices.find((i) => i.id === selectedInvoiceId) ??
      yearInvoicesDesc[0] ??
      null
    );
  }, [invoices, selectedInvoiceId, yearInvoicesDesc]);

  const selectedGlobalIdx = useMemo(() => {
    if (!selectedInvoice) return -1;
    return invoices.findIndex((i) => i.id === selectedInvoice.id);
  }, [invoices, selectedInvoice]);

  const previousInvoice = useMemo(() => {
    if (selectedGlobalIdx === -1 || selectedGlobalIdx + 1 >= invoices.length) return null;
    return invoices[selectedGlobalIdx + 1] ?? null;
  }, [invoices, selectedGlobalIdx]);

  function selectInvoice(inv: InvoiceDto) {
    setSelectedInvoiceId(inv.id);
    setSelectedYear(inv.billingMonth.slice(0, 4));
  }

  function handleSelectYear(year: string) {
    setSelectedYear(year);
    const latestInYear = invoices.find((inv) => inv.billingMonth.startsWith(`${year}-`));
    if (latestInYear) {
      setSelectedInvoiceId(latestInYear.id);
    }
  }

  async function handleLogout() {
    await logoutSession();
    router.push('/');
    router.refresh();
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-center text-sm text-slate-600">
        Đang tải hóa đơn phòng của bạn...
      </div>
    );
  }

  if (!session) return null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6 sm:py-8">
      <header className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-white p-4 shadow-xs sm:mb-6 sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white sm:h-12 sm:w-12">
            <DoorOpen size={24} weight="duotone" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold uppercase tracking-wider text-teal-700">
              {session.roomCode} — {session.roomName}
            </p>
            <h1 className="truncate text-lg font-bold text-teal-950 sm:text-xl">
              Xin chào, {session.tenantName}
            </h1>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setCoTenantsOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/70 px-3 text-sm font-semibold text-teal-800 transition-colors hover:bg-teal-100"
          >
            <Users size={18} aria-hidden="true" />
            <span className="hidden sm:inline">Thêm bạn cùng phòng</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <SignOut size={18} aria-hidden="true" />
            <span className="hidden sm:inline">Đăng xuất</span>
          </button>
        </div>
      </header>

      {invoices.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
          Chưa có hóa đơn nào được phát hành trong đợt thuê hiện tại.
        </div>
      ) : (
        <>
          {/* Mobile & Tablet (< lg): Compact 1-bar Year + Horizontal Scrollable Month Pills */}
          <section
            aria-label="Chọn nhanh năm và tháng trên di động"
            className="mb-4 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs lg:hidden"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label htmlFor="mobile-year-select" className="text-xs font-semibold text-slate-600">
                  Năm
                </label>
                <div className="w-28">
                  <SelectDropdown
                    id="mobile-year-select"
                    ariaLabel="Chọn năm hóa đơn"
                    size="sm"
                    value={selectedYear}
                    options={years.map((y) => ({ value: y, label: `Năm ${y}` }))}
                    onChange={handleSelectYear}
                  />
                </div>
              </div>
            </div>

            <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1">
              {yearInvoicesDesc.map((inv) => {
                const isSelected = selectedInvoice?.id === inv.id;
                const isPaid = inv.paymentStatus === 'PAID';
                const monthNum = inv.billingMonth.slice(5, 7);

                return (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => selectInvoice(inv)}
                    className={`flex min-h-11 shrink-0 snap-start items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${isSelected
                        ? 'border-teal-700 bg-teal-700 text-white shadow-xs'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-teal-300'
                      }`}
                  >
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${isSelected
                          ? isPaid
                            ? 'bg-teal-200'
                            : 'bg-rose-300'
                          : isPaid
                            ? 'bg-teal-600'
                            : 'bg-rose-500'
                        }`}
                    />
                    <span className="font-mono text-xs font-bold whitespace-nowrap">T{monthNum}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums whitespace-nowrap ${isSelected ? 'text-teal-100' : 'text-slate-500'
                        }`}
                    >
                      {formatShortVnd(inv.totalAmountVnd)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Desktop (>= lg) 2-Column Layout + Mobile Invoice Detail */}
          <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
            <section
              aria-label="Chọn năm và tháng xem hóa đơn"
              className="hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:sticky lg:top-6 lg:col-span-4 lg:block"
            >
              <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
                <h2 className="flex items-center gap-1.5 whitespace-nowrap text-sm font-bold text-slate-900">
                  <CalendarBlank size={18} className="shrink-0 text-teal-700" aria-hidden="true" />
                  <span>Chọn kỳ hóa đơn</span>
                </h2>

                <div className="w-28 shrink-0">
                  <SelectDropdown
                    id="desktop-year-select"
                    ariaLabel="Chọn năm hóa đơn"
                    size="sm"
                    align="right"
                    value={selectedYear}
                    options={years.map((y) => ({ value: y, label: `Năm ${y}` }))}
                    onChange={handleSelectYear}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {yearInvoicesDesc.map((inv) => {
                  const isSelected = selectedInvoice?.id === inv.id;
                  const isPaid = inv.paymentStatus === 'PAID';
                  const monthNum = inv.billingMonth.slice(5, 7);

                  return (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => selectInvoice(inv)}
                      className={`flex flex-col justify-between rounded-xl border p-2.5 text-left transition-colors ${isSelected
                          ? 'border-teal-600 bg-teal-50/70 ring-1 ring-teal-600/20'
                          : 'border-slate-200 bg-white hover:border-teal-300 hover:bg-slate-50/60'
                        }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`inline-flex h-6 items-center rounded-md px-2 font-mono text-xs font-bold ${isSelected ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-800'
                            }`}
                        >
                          Tháng {monthNum}
                        </span>
                        {isPaid ? (
                          <CheckCircle
                            size={15}
                            weight="fill"
                            className="shrink-0 text-teal-600"
                            aria-label="Đã đóng tiền"
                          />
                        ) : (
                          <Clock
                            size={15}
                            weight="fill"
                            className="shrink-0 text-rose-600"
                            aria-label="Chưa đóng tiền"
                          />
                        )}
                      </div>

                      <div className="mt-2 flex items-baseline justify-between gap-1">
                        <span
                          className={`text-[11px] font-semibold ${isPaid ? 'text-teal-700' : 'text-rose-700'
                            }`}
                        >
                          {isPaid ? 'Đã đóng' : 'Chưa đóng'}
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                          {formatShortVnd(inv.totalAmountVnd)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section aria-label="Chi tiết hóa đơn tháng đang chọn" className="lg:col-span-8">
              {selectedInvoice && (
                <TenantInvoiceDetailCard
                  invoice={selectedInvoice}
                  previousInvoice={previousInvoice}
                  onZoomPhoto={setZoomPhotoUrl}
                />
              )}
            </section>
          </div>
        </>
      )}

      {coTenantsOpen && (
        <CoTenantsModal
          mode="TENANT"
          roomCode={session.roomCode}
          currentCoTenantId={session.coTenantId ?? null}
          isCurrentPrimaryTenant={session.isPrimaryTenant ?? true}
          onClose={() => setCoTenantsOpen(false)}
        />
      )}

      {zoomPhotoUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomPhotoUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
        >
          <div className="relative max-h-[90vh] max-w-4xl">
            <button
              type="button"
              onClick={() => setZoomPhotoUrl(null)}
              aria-label="Đóng ảnh"
              className="absolute -top-10 right-0 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-900"
            >
              <X size={20} />
            </button>
            <img
              src={zoomPhotoUrl}
              alt="Ảnh đồng hồ phóng to"
              className="max-h-[85vh] rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
