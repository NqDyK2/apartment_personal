'use client';

import { formatVnd, type LandlordInvoiceItem, type RoomDto } from '@motel/shared';
import {
  Buildings,
  CalendarBlank,
  ChartBar,
  CheckCircle,
  Clock,
  Receipt,
  Scan,
  SignOut,
} from '@phosphor-icons/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchCurrentSession,
  fetchLandlordRooms,
  fetchMonthlyInvoices,
  logoutSession,
  updateInvoicePaymentStatus,
} from '@/lib/api-client';
import { ElectricPanelBatchModal } from './ElectricPanelBatchModal';
import { IssueInvoiceModal } from './IssueInvoiceModal';

export function LandlordBillingView() {
  const router = useRouter();
  const [billingMonth, setBillingMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [rooms, setRooms] = useState<RoomDto[]>([]);
  const [invoices, setInvoices] = useState<LandlordInvoiceItem[]>([]);
  const [displayName, setDisplayName] = useState('Chủ trọ');
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [billingRoomId, setBillingRoomId] = useState<number | null>(null);
  const [panelModalOpen, setPanelModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const session = await fetchCurrentSession();
      if (!session || session.role !== 'LANDLORD') {
        router.replace('/landlord/login');
        return;
      }
      setDisplayName(session.displayName);
      const [roomList, invRes] = await Promise.all([
        fetchLandlordRooms(),
        fetchMonthlyInvoices(billingMonth),
      ]);
      setRooms(roomList);
      setInvoices(invRes.invoices);
    } finally {
      setLoading(false);
    }
  }, [router, billingMonth]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }

  async function handleTogglePaid(inv: LandlordInvoiceItem) {
    setTogglingId(inv.id);
    const nextStatus = inv.paymentStatus === 'PAID' ? 'UNPAID' : 'PAID';
    try {
      await updateInvoicePaymentStatus(inv.id, nextStatus);
      showToast(
        nextStatus === 'PAID'
          ? `Đã đánh dấu phòng ${inv.roomCode} ĐÃ ĐÓNG TIỀN kỳ ${billingMonth}.`
          : `Đã chuyển phòng ${inv.roomCode} về trạng thái CHƯA ĐÓNG TIỀN.`
      );
      await loadData();
    } finally {
      setTogglingId(null);
    }
  }

  async function handleLogout() {
    await logoutSession();
    router.push('/landlord/login');
    router.refresh();
  }

  const occupiedRooms = useMemo(() => rooms.filter((r) => r.status === 'OCCUPIED'), [rooms]);

  const invoiceByTenancyId = useMemo(() => {
    const map = new Map<number, LandlordInvoiceItem>();
    for (const inv of invoices) {
      if (!map.has(inv.tenancyId)) map.set(inv.tenancyId, inv);
    }
    return map;
  }, [invoices]);

  const paidInvoices = invoices.filter((i) => i.paymentStatus === 'PAID');
  const totalExpected = invoices.reduce((sum, i) => sum + i.totalAmountVnd, 0);
  const totalCollected = paidInvoices.reduce((sum, i) => sum + i.totalAmountVnd, 0);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-slate-600">
        Đang tải danh sách hóa đơn tháng {billingMonth}...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-700 text-white">
            <Receipt size={22} weight="duotone" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Chốt Hóa đơn &amp; Thu tiền</h1>
            <p className="text-xs text-slate-500">Quản trị viên: {displayName}</p>
          </div>
        </div>

        <nav aria-label="Menu chủ trọ" className="flex flex-wrap items-center gap-2">
          <Link
            href="/landlord/rooms"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Buildings size={18} aria-hidden="true" />
            Sơ đồ Phòng
          </Link>
          <span className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-teal-50 px-3.5 text-sm font-semibold text-teal-800">
            <Scan size={18} weight="duotone" aria-hidden="true" />
            Chốt Hóa đơn &amp; Thu tiền
          </span>
          <span
            title="Sẽ mở ở FEAT-004"
            className="inline-flex h-10 cursor-not-allowed items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-400"
          >
            <ChartBar size={18} aria-hidden="true" />
            Thống kê (FEAT-004)
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <SignOut size={18} aria-hidden="true" />
            <span>Đăng xuất</span>
          </button>
        </nav>
      </header>

      {toast && (
        <div
          role="status"
          className="mb-5 flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900"
        >
          <CheckCircle size={18} weight="fill" className="text-teal-700" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {/* Month Filter & KPIs */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-600">
          Chốt từng phòng hoặc quét nhanh 1 ảnh chứa cả 3 đồng hồ điện của 1 tầng.
        </p>
        <button
          type="button"
          onClick={() => setPanelModalOpen(true)}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-amber-600 px-4 text-xs font-semibold text-white shadow-xs hover:bg-amber-700"
        >
          <Scan size={16} weight="bold" aria-hidden="true" />
          Quét ảnh 3 đồng hồ điện (1 tầng)
        </button>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <label htmlFor="billing-month" className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <CalendarBlank size={14} aria-hidden="true" /> Kỳ hóa đơn
          </label>
          <input
            id="billing-month"
            type="month"
            value={billingMonth}
            onChange={(e) => setBillingMonth(e.target.value)}
            className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm font-semibold text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Đã đóng tiền</span>
          <p className="mt-1 font-mono text-2xl font-bold text-teal-700 tabular-nums">
            {paidInvoices.length} / {invoices.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Tổng đã thu</span>
          <p className="mt-1 font-mono text-xl font-bold text-teal-800 tabular-nums">
            {formatVnd(totalCollected)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Còn chưa thu</span>
          <p className="mt-1 font-mono text-xl font-bold text-rose-700 tabular-nums">
            {formatVnd(Math.max(0, totalExpected - totalCollected))}
          </p>
        </div>
      </div>

      {/* Occupied Rooms Billing List */}
      {occupiedRooms.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
          Chưa có phòng nào đang có khách thuê. Hãy thêm khách thuê ở trang{' '}
          <Link href="/landlord/rooms" className="font-semibold text-teal-700 underline">
            Sơ đồ Phòng
          </Link>
          .
        </div>
      ) : (
        <div className="space-y-3">
          {occupiedRooms.map((room) => {
            const inv = room.activeTenancy
              ? invoiceByTenancyId.get(room.activeTenancy.id)
              : undefined;
            const isPaid = inv?.paymentStatus === 'PAID';
            return (
              <article
                key={room.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="min-w-[220px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-900">
                      {room.code}
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      {room.activeTenancy?.tenantName}
                    </span>
                    {inv ? (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isPaid
                            ? 'bg-teal-50 text-teal-800'
                            : 'bg-rose-50 text-rose-800'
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

                  {inv ? (
                    <p className="mt-1.5 text-xs text-slate-600">
                      Phòng {formatVnd(inv.roomRentVnd)} + DV {formatVnd(inv.commonServiceFeeVnd)}
                      {inv.extraFeeVnd > 0 ? ` + Phụ thu ${formatVnd(inv.extraFeeVnd)}` : ''} + Điện{' '}
                      {inv.electricUsage} kWh ({formatVnd(inv.electricFeeVnd)}) + Nước {inv.waterUsage} m³ (
                      {formatVnd(inv.waterFeeVnd)})
                    </p>
                  ) : (
                    <p className="mt-1.5 text-xs text-slate-500">
                      Bấm &ldquo;Chốt hóa đơn&rdquo; để nhập/upload ảnh điện nước cho kỳ {billingMonth}.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {inv && (
                    <div className="text-right">
                      <span className="block text-[11px] text-slate-500">Tổng kỳ {billingMonth}</span>
                      <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                        {formatVnd(inv.totalAmountVnd)}
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setBillingRoomId(room.id)}
                    className="h-10 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    {inv ? 'Sửa / Xem chốt số' : 'Chốt hóa đơn'}
                  </button>

                  {inv && (
                    <button
                      type="button"
                      disabled={togglingId === inv.id}
                      onClick={() => void handleTogglePaid(inv)}
                      className={`h-10 rounded-xl px-3.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                        isPaid
                          ? 'border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100'
                          : 'bg-teal-700 text-white hover:bg-teal-800'
                      }`}
                    >
                      {togglingId === inv.id
                        ? 'Đang cập nhật...'
                        : isPaid
                          ? 'Hoàn chưa đóng'
                          : 'Đánh dấu đã đóng tiền'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {billingRoomId !== null && (
        <IssueInvoiceModal
          roomId={billingRoomId}
          billingMonth={billingMonth}
          onClose={() => setBillingRoomId(null)}
          onIssued={() => {
            setBillingRoomId(null);
            showToast(`Đã chốt và phát hành hóa đơn tháng ${billingMonth} thành công.`);
            void loadData();
          }}
        />
      )}

      {panelModalOpen && (
        <ElectricPanelBatchModal
          billingMonth={billingMonth}
          rooms={rooms}
          onClose={() => setPanelModalOpen(false)}
          onSaved={(count) => {
            setPanelModalOpen(false);
            showToast(`Đã chốt chỉ số điện cho ${count} phòng kỳ ${billingMonth} từ ảnh bảng điện.`);
            void loadData();
          }}
        />
      )}
    </div>
  );
}
