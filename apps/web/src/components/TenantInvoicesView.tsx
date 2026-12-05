'use client';

import { formatVnd, type AuthSession, type InvoiceDto } from '@motel/shared';
import {
  CalendarBlank,
  CheckCircle,
  Clock,
  DoorOpen,
  Drop,
  Image as ImageIcon,
  Lightning,
  PlusCircle,
  Receipt,
  SignOut,
  Sparkle,
  Wrench,
  X,
} from '@phosphor-icons/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { fetchTenantInvoices, getMeterPhotoUrl, logoutSession } from '@/lib/api-client';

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

export function TenantInvoicesView() {
  const router = useRouter();
  const [session, setSession] = useState<Extract<AuthSession, { role: 'TENANT' }> | null>(null);
  const [invoices, setInvoices] = useState<InvoiceDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [zoomPhotoUrl, setZoomPhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchTenantInvoices()
      .then((data) => {
        if (!active) return;
        setSession(data.session);
        setInvoices(data.invoices);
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
  }, [router]);

  async function handleLogout() {
    await logoutSession();
    router.push('/');
    router.refresh();
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center text-sm text-slate-600">
        Đang tải hóa đơn phòng của bạn...
      </div>
    );
  }

  if (!session) return null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-teal-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
            <DoorOpen size={26} weight="duotone" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              {session.roomCode} — {session.roomName}
            </p>
            <h1 className="text-xl font-bold text-teal-950">Xin chào, {session.tenantName}</h1>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          <SignOut size={18} aria-hidden="true" />
          <span>Đăng xuất</span>
        </button>
      </header>

      <section aria-labelledby="tenant-invoices-heading" className="space-y-4">
        <h2
          id="tenant-invoices-heading"
          className="flex items-center gap-2 text-base font-semibold text-slate-800"
        >
          <Receipt size={20} weight="duotone" className="text-teal-700" aria-hidden="true" />
          <span>Hóa đơn tiền phòng của bạn ({invoices.length} kỳ)</span>
        </h2>

        {invoices.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
            Chưa có hóa đơn nào được phát hành trong đợt thuê hiện tại.
          </div>
        ) : (
          invoices.map((inv, idx) => {
            const isPaid = inv.paymentStatus === 'PAID';
            return (
              <article
                key={inv.id}
                className={`rounded-2xl border bg-white p-5 shadow-xs sm:p-6 ${
                  idx === 0 ? 'border-teal-300 ring-1 ring-teal-600/15' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-base font-bold text-slate-900">
                        <CalendarBlank size={18} className="text-teal-700" aria-hidden="true" />
                        Kỳ tháng {inv.billingMonth}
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

                      {inv.invoiceType === 'INITIAL_MOVE_IN' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          <Sparkle size={13} weight="fill" aria-hidden="true" />
                          Nhận phòng mới
                        </span>
                      )}
                    </div>
                    {isPaid && inv.paidAt && (
                      <p className="text-xs text-teal-700">
                        Chủ trọ đã xác nhận lúc {formatPaidDate(inv.paidAt)}
                      </p>
                    )}
                  </div>

                  <div className="text-right">
                    <span className="block text-xs text-slate-500">Tổng thanh toán</span>
                    <span className="font-mono text-2xl font-bold text-teal-700 tabular-nums">
                      {formatVnd(inv.totalAmountVnd)}
                    </span>
                  </div>
                </div>

                <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-slate-50 p-3.5">
                    <dt className="text-xs font-medium text-slate-500">Tiền phòng cơ bản</dt>
                    <dd className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                      {formatVnd(inv.roomRentVnd)}
                    </dd>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3.5">
                    <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                      <Wrench size={14} aria-hidden="true" /> Tiền dịch vụ chung
                    </dt>
                    <dd className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                      {formatVnd(inv.commonServiceFeeVnd)}
                    </dd>
                  </div>

                  <div className="rounded-xl bg-amber-50/70 p-3.5">
                    <dt className="flex items-center gap-1.5 text-xs font-medium text-amber-900">
                      <Lightning size={15} weight="duotone" aria-hidden="true" />
                      Điện ({inv.prevElectricIndex} → {inv.currElectricIndex} = {inv.electricUsage} kWh)
                    </dt>
                    <dd className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                      {formatVnd(inv.electricFeeVnd)}
                    </dd>
                  </div>

                  <div className="rounded-xl bg-sky-50/70 p-3.5">
                    <dt className="flex items-center gap-1.5 text-xs font-medium text-sky-900">
                      <Drop size={15} weight="duotone" aria-hidden="true" />
                      Nước ({inv.prevWaterIndex} → {inv.currWaterIndex} = {inv.waterUsage} m³)
                    </dt>
                    <dd className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                      {formatVnd(inv.waterFeeVnd)}
                    </dd>
                  </div>
                </dl>

                {inv.extraFeeVnd > 0 && (
                  <div className="mt-3 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-xs text-amber-950">
                    <span className="flex items-center gap-1.5 font-medium">
                      <PlusCircle size={15} weight="fill" className="text-amber-700" aria-hidden="true" />
                      Phụ thu{inv.extraFeeNote ? `: ${inv.extraFeeNote}` : ''}
                    </span>
                    <span className="font-mono font-bold tabular-nums">{formatVnd(inv.extraFeeVnd)}</span>
                  </div>
                )}

                {(inv.electricPhotoPath || inv.waterPhotoPath) && (
                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <ImageIcon size={15} aria-hidden="true" />
                      Ảnh chụp đồng hồ đối chứng (bấm để phóng to)
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {inv.electricPhotoPath && (
                        <button
                          type="button"
                          onClick={() => setZoomPhotoUrl(getMeterPhotoUrl(inv.electricPhotoPath!))}
                          className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-left hover:border-teal-400"
                        >
                          <img
                            src={getMeterPhotoUrl(inv.electricPhotoPath)}
                            alt={`Ảnh đồng hồ điện kỳ ${inv.billingMonth}`}
                            className="h-36 w-full object-cover"
                          />
                          <span className="block px-3 py-1.5 text-xs font-medium text-slate-700">
                            Đồng hồ Điện (chỉ số mới: {inv.currElectricIndex})
                          </span>
                        </button>
                      )}
                      {inv.waterPhotoPath && (
                        <button
                          type="button"
                          onClick={() => setZoomPhotoUrl(getMeterPhotoUrl(inv.waterPhotoPath!))}
                          className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-left hover:border-teal-400"
                        >
                          <img
                            src={getMeterPhotoUrl(inv.waterPhotoPath)}
                            alt={`Ảnh đồng hồ nước kỳ ${inv.billingMonth}`}
                            className="h-36 w-full object-cover"
                          />
                          <span className="block px-3 py-1.5 text-xs font-medium text-slate-700">
                            Đồng hồ Nước (chỉ số mới: {inv.currWaterIndex})
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>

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
