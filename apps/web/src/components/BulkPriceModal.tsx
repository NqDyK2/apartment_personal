'use client';

import type { BulkPriceScope, BulkUpdateRoomPricesInput, RoomDto } from '@motel/shared';
import { CurrencyCircleDollar, Info, WarningCircle, X } from '@phosphor-icons/react';
import { useMemo, useState, type FormEvent } from 'react';
import { ApiClientError, bulkUpdateRoomPrices } from '@/lib/api-client';

interface BulkPriceModalProps {
  rooms: RoomDto[];
  initialFloor: number | 'ALL';
  onClose: () => void;
  onUpdated: (updatedCount: number, rooms: RoomDto[]) => void;
}

export function BulkPriceModal({
  rooms,
  initialFloor,
  onClose,
  onUpdated,
}: BulkPriceModalProps) {
  const floors = useMemo(() => {
    const set = new Set<number>();
    for (const r of rooms) set.add(r.floor);
    return Array.from(set).sort((a, b) => a - b);
  }, [rooms]);

  const [scope, setScope] = useState<BulkPriceScope>(initialFloor === 'ALL' ? 'ALL' : 'FLOOR');
  const [floor, setFloor] = useState<number>(
    initialFloor === 'ALL' ? (floors[0] ?? 1) : initialFloor
  );
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const [baseRentVnd, setBaseRentVnd] = useState('');
  const [commonServiceFeeVnd, setCommonServiceFeeVnd] = useState('');
  const [electricUnitPriceVnd, setElectricUnitPriceVnd] = useState('');
  const [waterUnitPriceVnd, setWaterUnitPriceVnd] = useState('');
  const [extraFeeVnd, setExtraFeeVnd] = useState('');
  const [extraFeeNote, setExtraFeeNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const affectedCount = useMemo(() => {
    if (scope === 'ALL') return rooms.length;
    if (scope === 'FLOOR') return rooms.filter((r) => r.floor === floor).length;
    return selectedIds.length;
  }, [scope, floor, selectedIds, rooms]);

  function toggleRoomId(id: number) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const payload: BulkUpdateRoomPricesInput = {
      scope,
      ...(scope === 'FLOOR' ? { floor } : {}),
      ...(scope === 'SELECTED' ? { roomIds: selectedIds } : {}),
      ...(baseRentVnd.trim() !== '' ? { baseRentVnd: Math.trunc(Number(baseRentVnd)) } : {}),
      ...(commonServiceFeeVnd.trim() !== ''
        ? { commonServiceFeeVnd: Math.trunc(Number(commonServiceFeeVnd)) }
        : {}),
      ...(electricUnitPriceVnd.trim() !== ''
        ? { electricUnitPriceVnd: Math.trunc(Number(electricUnitPriceVnd)) }
        : {}),
      ...(waterUnitPriceVnd.trim() !== ''
        ? { waterUnitPriceVnd: Math.trunc(Number(waterUnitPriceVnd)) }
        : {}),
      ...(extraFeeVnd.trim() !== '' ? { extraFeeVnd: Math.trunc(Number(extraFeeVnd)) } : {}),
      ...(extraFeeNote.trim() !== '' ? { extraFeeNote: extraFeeNote.trim() } : {}),
    };

    if (
      payload.baseRentVnd === undefined &&
      payload.commonServiceFeeVnd === undefined &&
      payload.electricUnitPriceVnd === undefined &&
      payload.waterUnitPriceVnd === undefined &&
      payload.extraFeeVnd === undefined &&
      payload.extraFeeNote === undefined
    ) {
      setErrorMsg('Vui lòng nhập ít nhất 01 khoản giá cần cập nhật.');
      return;
    }

    if (scope === 'SELECTED' && selectedIds.length === 0) {
      setErrorMsg('Vui lòng tích chọn ít nhất 01 phòng để áp dụng.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await bulkUpdateRoomPrices(payload);
      onUpdated(res.updatedCount, res.rooms);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Không thể cập nhật giá hàng loạt.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-price-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <CurrencyCircleDollar size={22} weight="duotone" aria-hidden="true" />
            </div>
            <div>
              <h2 id="bulk-price-modal-title" className="text-lg font-bold text-slate-900">
                Sửa giá hàng loạt
              </h2>
              <p className="text-xs text-slate-500">
                Nhập tự do mọi mức giá VND cho toàn tòa nhà, theo tầng hoặc các phòng tự chọn
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X size={20} />
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
          >
            <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <span className="mb-1.5 block text-sm font-semibold text-slate-800">Phạm vi áp dụng</span>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
              {(
                [
                  { value: 'ALL', label: `Toàn nhà (${rooms.length})` },
                  { value: 'FLOOR', label: 'Theo tầng' },
                  { value: 'SELECTED', label: 'Chọn phòng' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setScope(opt.value)}
                  className={`h-10 rounded-lg px-2 text-xs font-semibold transition-colors sm:text-sm ${
                    scope === opt.value
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {scope === 'FLOOR' && (
            <div>
              <label htmlFor="bulk-floor" className="mb-1 block text-sm font-medium text-slate-800">
                Chọn tầng áp dụng
              </label>
              <select
                id="bulk-floor"
                value={floor}
                onChange={(e) => setFloor(Number(e.target.value))}
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              >
                {floors.map((f) => (
                  <option key={f} value={f}>
                    Tầng {f} ({rooms.filter((r) => r.floor === f).length} phòng)
                  </option>
                ))}
              </select>
            </div>
          )}

          {scope === 'SELECTED' && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-800">
                  Tích chọn các phòng ({selectedIds.length}/{rooms.length})
                </span>
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedIds(rooms.map((r) => r.id))}
                    className="font-semibold text-teal-700 hover:underline"
                  >
                    Chọn hết
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="font-medium text-slate-500 hover:underline"
                  >
                    Bỏ chọn
                  </button>
                </div>
              </div>
              <div className="grid max-h-40 grid-cols-3 gap-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2.5 sm:grid-cols-4">
                {rooms.map((r) => {
                  const checked = selectedIds.includes(r.id);
                  return (
                    <label
                      key={r.id}
                      className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors ${
                        checked
                          ? 'border-teal-600 bg-teal-50 text-teal-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRoomId(r.id)}
                        className="accent-teal-700"
                      />
                      <span className="truncate font-mono">{r.code}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <p className="text-xs font-medium text-slate-600">
              Chỉ điền vào những ô bạn muốn đổi giá (nhập bất kỳ số nguyên VND nào). Ô để trống sẽ giữ nguyên giá cũ.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="bulk-rent" className="mb-1 block text-sm font-medium text-slate-800">
                  Giá phòng cơ bản (VND)
                </label>
                <input
                  id="bulk-rent"
                  type="number"
                  min={0}
                  step={1}
                  placeholder="Để trống nếu giữ nguyên"
                  value={baseRentVnd}
                  onChange={(e) => setBaseRentVnd(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm placeholder:font-sans placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="bulk-service" className="mb-1 block text-sm font-medium text-slate-800">
                  Dịch vụ chung (VND)
                </label>
                <input
                  id="bulk-service"
                  type="number"
                  min={0}
                  step={1}
                  placeholder="Mặc định 300000"
                  value={commonServiceFeeVnd}
                  onChange={(e) => setCommonServiceFeeVnd(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm placeholder:font-sans placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="bulk-electric" className="mb-1 block text-sm font-medium text-slate-800">
                  Đơn giá điện (VND / kWh)
                </label>
                <input
                  id="bulk-electric"
                  type="number"
                  min={0}
                  step={1}
                  placeholder="Ví dụ: 3800"
                  value={electricUnitPriceVnd}
                  onChange={(e) => setElectricUnitPriceVnd(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm placeholder:font-sans placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="bulk-water" className="mb-1 block text-sm font-medium text-slate-800">
                  Đơn giá nước (VND / m³)
                </label>
                <input
                  id="bulk-water"
                  type="number"
                  min={0}
                  step={1}
                  placeholder="Ví dụ: 25000"
                  value={waterUnitPriceVnd}
                  onChange={(e) => setWaterUnitPriceVnd(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm placeholder:font-sans placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="bulk-extra" className="mb-1 block text-sm font-medium text-slate-800">
                  Phụ thu phòng (VND)
                </label>
                <input
                  id="bulk-extra"
                  type="number"
                  min={0}
                  step={1}
                  placeholder="Để trống nếu giữ nguyên"
                  value={extraFeeVnd}
                  onChange={(e) => setExtraFeeVnd(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm placeholder:font-sans placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="bulk-extra-note" className="mb-1 block text-sm font-medium text-slate-800">
                  Ghi chú phụ thu
                </label>
                <input
                  id="bulk-extra-note"
                  type="text"
                  placeholder="VD: Thêm xe / thêm người"
                  value={extraFeeNote}
                  onChange={(e) => setExtraFeeNote(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-xs text-sky-950">
            <Info size={16} weight="fill" className="mt-0.5 shrink-0 text-sky-700" aria-hidden="true" />
            <span>
              Sẽ cập nhật cho <strong>{affectedCount} phòng</strong>. Các hóa đơn đã phát hành ở các kỳ trước vẫn giữ nguyên đơn giá lịch sử.
            </span>
          </div>

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-11 rounded-xl border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting || affectedCount === 0}
              className="h-11 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {submitting ? 'Đang cập nhật...' : `Áp dụng cho ${affectedCount} phòng`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
