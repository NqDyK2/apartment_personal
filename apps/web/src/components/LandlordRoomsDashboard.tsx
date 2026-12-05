'use client';

import type { LandlordInvoiceItem, RoomDto } from '@motel/shared';
import {
  Buildings,
  ChartBar,
  CheckCircle,
  CurrencyCircleDollar,
  MagnifyingGlass,
  Plus,
  Scan,
  SignOut,
  Sparkle,
  Stack,
} from '@phosphor-icons/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchCurrentSession,
  fetchLandlordRooms,
  fetchMonthlyInvoices,
  logoutSession,
  seedPresetRooms,
  updateInvoicePaymentStatus,
} from '@/lib/api-client';
import { AssignTenantModal } from './AssignTenantModal';
import { BulkPriceModal } from './BulkPriceModal';
import { RoomCard } from './RoomCard';
import { RoomFormModal } from './RoomFormModal';

export function LandlordRoomsDashboard() {
  const router = useRouter();
  const currentMonth = useMemo(() => new Date().toISOString().slice(0, 7), []);
  const [rooms, setRooms] = useState<RoomDto[]>([]);
  const [monthInvoices, setMonthInvoices] = useState<LandlordInvoiceItem[]>([]);
  const [displayName, setDisplayName] = useState('Chủ trọ');
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [selectedFloor, setSelectedFloor] = useState<number | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [roomModalTarget, setRoomModalTarget] = useState<RoomDto | null | undefined>(undefined);
  const [assignTarget, setAssignTarget] = useState<RoomDto | null>(null);
  const [bulkPriceOpen, setBulkPriceOpen] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const session = await fetchCurrentSession();
      if (!session || session.role !== 'LANDLORD') {
        router.replace('/landlord/login');
        return;
      }
      setDisplayName(session.displayName);
      const [list, invRes] = await Promise.all([
        fetchLandlordRooms(),
        fetchMonthlyInvoices(currentMonth),
      ]);
      setRooms(list);
      setMonthInvoices(invRes.invoices);
    } finally {
      setLoading(false);
    }
  }, [router, currentMonth]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleLogout() {
    await logoutSession();
    router.push('/landlord/login');
    router.refresh();
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }

  async function handleSeedBuilding() {
    setSeeding(true);
    try {
      const res = await seedPresetRooms();
      setRooms(res.rooms);
      showToast(
        res.createdCount > 0
          ? `Đã khởi tạo thêm ${res.createdCount} phòng theo sơ đồ 7 tầng.`
          : 'Sơ đồ 7 tầng đã đầy đủ, không có phòng nào cần thêm.'
      );
    } finally {
      setSeeding(false);
    }
  }

  async function handleTogglePaid(inv: LandlordInvoiceItem) {
    const nextStatus = inv.paymentStatus === 'PAID' ? 'UNPAID' : 'PAID';
    await updateInvoicePaymentStatus(inv.id, nextStatus);
    showToast(
      nextStatus === 'PAID'
        ? `Đã đánh dấu phòng ${inv.roomCode} ĐÃ ĐÓNG TIỀN kỳ ${currentMonth}.`
        : `Đã chuyển phòng ${inv.roomCode} về CHƯA ĐÓNG TIỀN kỳ ${currentMonth}.`
    );
    void loadData();
  }

  const invoiceByTenancyId = useMemo(() => {
    const map = new Map<number, LandlordInvoiceItem>();
    for (const inv of monthInvoices) {
      if (!map.has(inv.tenancyId)) map.set(inv.tenancyId, inv);
    }
    return map;
  }, [monthInvoices]);

  const floors = useMemo(() => {
    const set = new Set<number>();
    for (const r of rooms) set.add(r.floor);
    return Array.from(set).sort((a, b) => a - b);
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rooms.filter((r) => {
      if (selectedFloor !== 'ALL' && r.floor !== selectedFloor) return false;
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        (r.activeTenancy?.tenantName.toLowerCase().includes(q) ?? false) ||
        (r.activeTenancy?.tenantPhone.includes(q) ?? false)
      );
    });
  }, [rooms, selectedFloor, searchQuery]);

  const groupedByFloor = useMemo(() => {
    const map = new Map<number, RoomDto[]>();
    for (const r of filteredRooms) {
      const arr = map.get(r.floor) ?? [];
      arr.push(r);
      map.set(r.floor, arr);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [filteredRooms]);

  const occupiedCount = rooms.filter((r) => r.status === 'OCCUPIED').length;
  const availableCount = rooms.length - occupiedCount;
  const occupancyRate = rooms.length > 0 ? Math.round((occupiedCount / rooms.length) * 100) : 0;

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-slate-600">
        Đang tải sơ đồ tòa nhà 7 tầng...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-700 text-white">
            <Buildings size={22} weight="duotone" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Quản lý Khu trọ 7 Tầng</h1>
            <p className="text-xs text-slate-500">Quản trị viên: {displayName}</p>
          </div>
        </div>

        <nav aria-label="Menu chủ trọ" className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-teal-50 px-3.5 text-sm font-semibold text-teal-800">
            <Buildings size={18} weight="duotone" aria-hidden="true" />
            Sơ đồ Phòng
          </span>
          <Link
            href="/landlord/billing"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Scan size={18} aria-hidden="true" />
            Chốt Hóa đơn &amp; Thu tiền
          </Link>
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

      <section className="mb-6 grid gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Tổng số phòng</span>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">{rooms.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Đang có người ở</span>
          <p className="mt-1 font-mono text-2xl font-bold text-teal-700 tabular-nums">{occupiedCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Phòng đang trống</span>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">{availableCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-xs font-medium text-slate-500">Tỷ lệ lấp đầy</span>
          <p className="mt-1 font-mono text-2xl font-bold text-sky-700 tabular-nums">{occupancyRate}%</p>
        </div>
      </section>

      <div className="mb-6 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[240px] flex-1">
            <MagnifyingGlass
              size={18}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Tìm mã phòng (P201, P702), tên khách hoặc SĐT..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50/50 pr-3.5 pl-10 text-sm text-slate-900 focus:border-teal-700 focus:bg-white focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {rooms.length < 19 && (
              <button
                type="button"
                onClick={handleSeedBuilding}
                disabled={seeding}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-teal-700 bg-teal-50 px-3.5 text-sm font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-50"
              >
                <Sparkle size={16} weight="duotone" aria-hidden="true" />
                <span>{seeding ? 'Đang tạo...' : 'Khởi tạo sơ đồ 7 tầng'}</span>
              </button>
            )}
            {rooms.length > 0 && (
              <button
                type="button"
                onClick={() => setBulkPriceOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <CurrencyCircleDollar size={18} weight="duotone" className="text-teal-700" aria-hidden="true" />
                <span>Sửa giá hàng loạt</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setRoomModalTarget(null)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
            >
              <Plus size={18} weight="bold" aria-hidden="true" />
              <span>Thêm phòng</span>
            </button>
          </div>
        </div>

        {floors.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setSelectedFloor('ALL')}
              className={`inline-flex h-8 items-center gap-1 rounded-lg px-3 text-xs font-semibold transition-colors ${
                selectedFloor === 'ALL'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Stack size={14} aria-hidden="true" />
              Tất cả ({rooms.length})
            </button>
            {floors.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setSelectedFloor(f)}
                className={`inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold transition-colors ${
                  selectedFloor === f
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Tầng {f}
              </button>
            ))}
          </div>
        )}
      </div>

      {groupedByFloor.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
          Không tìm thấy phòng phù hợp.
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByFloor.map(([floorNum, floorRooms]) => (
            <section key={floorNum} aria-label={`Tầng ${floorNum}`} className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-700">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-teal-700 font-mono text-xs text-white">
                    {floorNum}
                  </span>
                  <span>Tầng {floorNum}</span>
                </h2>
                <span className="text-xs font-medium text-slate-500">
                  {floorRooms.filter((r) => r.status === 'OCCUPIED').length}/{floorRooms.length} đang thuê
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {floorRooms.map((room) => (
                  <RoomCard
                    key={room.id}
                    room={room}
                    currentMonthInvoice={
                      room.activeTenancy
                        ? invoiceByTenancyId.get(room.activeTenancy.id)
                        : undefined
                    }
                    onEdit={setRoomModalTarget}
                    onAssignTenant={setAssignTarget}
                    onTogglePaid={(inv) => void handleTogglePaid(inv)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {roomModalTarget !== undefined && (
        <RoomFormModal
          room={roomModalTarget}
          onClose={() => setRoomModalTarget(undefined)}
          onSaved={() => {
            setRoomModalTarget(undefined);
            showToast('Đã lưu thông tin phòng thành công.');
            void loadData();
          }}
        />
      )}

      {assignTarget && (
        <AssignTenantModal
          room={assignTarget}
          onClose={() => setAssignTarget(null)}
          onAssigned={() => {
            const code = assignTarget.code;
            setAssignTarget(null);
            showToast(
              `Đã cập nhật người thuê mới cho ${code} và khởi tạo hóa đơn tiền phòng tháng hiện tại.`
            );
            void loadData();
          }}
        />
      )}

      {bulkPriceOpen && (
        <BulkPriceModal
          rooms={rooms}
          initialFloor={selectedFloor}
          onClose={() => setBulkPriceOpen(false)}
          onUpdated={(updatedCount, updatedRooms) => {
            setBulkPriceOpen(false);
            setRooms(updatedRooms);
            showToast(`Đã cập nhật giá thành công cho ${updatedCount} phòng.`);
          }}
        />
      )}
    </div>
  );
}
