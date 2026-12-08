'use client';

import { formatVnd, type LandlordInvoiceItem, type RoomDto } from '@motel/shared';
import {
  Buildings,
  CalendarBlank,
  ChartBar,
  CheckCircle,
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
import { BillingRoomRow } from './BillingRoomRow';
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
  const [selectedFloor, setSelectedFloor] = useState<number | 'ALL'>(1);
  const [panelFloor, setPanelFloor] = useState<number | null | false>(false);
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

  const floorGroups = useMemo(() => {
    const map = new Map<number, RoomDto[]>();
    for (const room of occupiedRooms) {
      const list = map.get(room.floor) ?? [];
      list.push(room);
      map.set(room.floor, list);
    }
    return [...map.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([floor, floorRooms]) => {
        const sorted = [...floorRooms].sort((a, b) => a.code.localeCompare(b.code, 'vi'));
        const paidCount = sorted.filter((r) => {
          const inv = r.activeTenancy ? invoiceByTenancyId.get(r.activeTenancy.id) : undefined;
          return inv?.paymentStatus === 'PAID';
        }).length;
        return { floor, rooms: sorted, paidCount };
      });
  }, [occupiedRooms, invoiceByTenancyId]);

  const activeFloor = useMemo(() => {
    if (selectedFloor === 'ALL') return 'ALL';
    if (floorGroups.some((g) => g.floor === selectedFloor)) return selectedFloor;
    return floorGroups[0]?.floor ?? 'ALL';
  }, [selectedFloor, floorGroups]);

  const visibleGroups = useMemo(
    () => (activeFloor === 'ALL' ? floorGroups : floorGroups.filter((g) => g.floor === activeFloor)),
    [floorGroups, activeFloor]
  );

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
      <div className="mb-5 grid gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <label
            htmlFor="billing-month"
            className="flex items-center gap-1.5 text-xs font-medium text-slate-500"
          >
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

      {/* Floor Selector Pills */}
      {occupiedRooms.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
          Chưa có phòng nào đang có khách thuê. Hãy thêm khách thuê ở trang{' '}
          <Link href="/landlord/rooms" className="font-semibold text-teal-700 underline">
            Sơ đồ Phòng
          </Link>
          .
        </div>
      ) : (
        <>
          <div className="mb-5 flex items-center gap-2 overflow-x-auto pb-1">
            {floorGroups.map((g) => {
              const isSelected = activeFloor === g.floor;
              const allPaid = g.paidCount === g.rooms.length && g.rooms.length > 0;
              return (
                <button
                  key={g.floor}
                  type="button"
                  onClick={() => setSelectedFloor(g.floor)}
                  className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'border-teal-700 bg-teal-700 text-white shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>Tầng {g.floor}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : allPaid
                          ? 'bg-teal-50 text-teal-800'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {g.paidCount}/{g.rooms.length}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setSelectedFloor('ALL')}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors ${
                activeFloor === 'ALL'
                  ? 'border-slate-800 bg-slate-800 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              Tất cả ({occupiedRooms.length})
            </button>
          </div>

          <div className="space-y-6">
            {visibleGroups.map((group) => (
              <section key={group.floor} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900">Tầng {group.floor}</h2>
                    <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-600">
                      {group.rooms.length} phòng · Đã thu {group.paidCount}/{group.rooms.length}
                    </span>
                  </div>

                  {group.rooms.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => setPanelFloor(group.floor)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-amber-700"
                    >
                      <Scan size={15} weight="bold" aria-hidden="true" />
                      Quét ảnh 3 đồng hồ Tầng {group.floor}
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  {group.rooms.map((room) => (
                    <BillingRoomRow
                      key={room.id}
                      room={room}
                      invoice={
                        room.activeTenancy ? invoiceByTenancyId.get(room.activeTenancy.id) : undefined
                      }
                      billingMonth={billingMonth}
                      togglingId={togglingId}
                      onOpenBilling={setBillingRoomId}
                      onTogglePaid={(inv) => void handleTogglePaid(inv)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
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

      {panelFloor !== false && (
        <ElectricPanelBatchModal
          billingMonth={billingMonth}
          rooms={rooms}
          initialFloor={panelFloor}
          onClose={() => setPanelFloor(false)}
          onSaved={(count) => {
            setPanelFloor(false);
            showToast(`Đã chốt chỉ số điện cho ${count} phòng kỳ ${billingMonth} từ ảnh bảng điện.`);
            void loadData();
          }}
        />
      )}
    </div>
  );
}
