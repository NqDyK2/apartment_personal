'use client';

import { DEFAULT_COMMON_SERVICE_FEE_VND, type CreateRoomInput, type RoomDto } from '@motel/shared';
import { WarningCircle, X } from '@phosphor-icons/react';
import { useState, type FormEvent } from 'react';
import { ApiClientError, createRoom, updateRoom } from '@/lib/api-client';

interface RoomFormModalProps {
  room: RoomDto | null;
  onClose: () => void;
  onSaved: () => void;
}

export function RoomFormModal({ room, onClose, onSaved }: RoomFormModalProps) {
  const [code, setCode] = useState(room?.code ?? '');
  const [name, setName] = useState(room?.name ?? '');
  const [floor, setFloor] = useState(String(room?.floor ?? 1));
  const [utilityGroupCode, setUtilityGroupCode] = useState(room?.utilityGroupCode ?? '');
  const [baseRentVnd, setBaseRentVnd] = useState(String(room?.baseRentVnd ?? 3000000));
  const [electricUnitPriceVnd, setElectricUnitPriceVnd] = useState(
    String(room?.electricUnitPriceVnd ?? 3500)
  );
  const [waterUnitPriceVnd, setWaterUnitPriceVnd] = useState(
    String(room?.waterUnitPriceVnd ?? 20000)
  );
  const [commonServiceFeeVnd, setCommonServiceFeeVnd] = useState(
    String(room?.commonServiceFeeVnd ?? DEFAULT_COMMON_SERVICE_FEE_VND)
  );
  const [extraFeeVnd, setExtraFeeVnd] = useState(String(room?.extraFeeVnd ?? 0));
  const [extraFeeNote, setExtraFeeNote] = useState(room?.extraFeeNote ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    const payload: CreateRoomInput = {
      code: code.trim(),
      name: name.trim(),
      floor: Number(floor),
      utilityGroupCode: utilityGroupCode.trim() ? utilityGroupCode.trim() : null,
      baseRentVnd: Math.trunc(Number(baseRentVnd)),
      electricUnitPriceVnd: Math.trunc(Number(electricUnitPriceVnd)),
      waterUnitPriceVnd: Math.trunc(Number(waterUnitPriceVnd)),
      commonServiceFeeVnd: Math.trunc(Number(commonServiceFeeVnd)),
      extraFeeVnd: Math.trunc(Number(extraFeeVnd || 0)),
      extraFeeNote: extraFeeNote.trim(),
    };

    try {
      if (room) {
        await updateRoom(room.id, payload);
      } else {
        await createRoom(payload);
      }
      onSaved();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Không thể lưu thông tin phòng.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 id="room-modal-title" className="text-lg font-bold text-slate-900">
            {room ? `Chỉnh sửa phòng ${room.code}` : 'Thêm phòng trọ mới'}
          </h2>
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
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="room-code" className="mb-1 block text-sm font-medium text-slate-800">
                Mã phòng
              </label>
              <input
                id="room-code"
                type="text"
                placeholder="P201"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="room-floor" className="mb-1 block text-sm font-medium text-slate-800">
                Tầng
              </label>
              <input
                id="room-floor"
                type="number"
                min={1}
                max={30}
                step={1}
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="room-cluster" className="mb-1 block text-sm font-medium text-slate-800">
                Nhóm ĐH chung
              </label>
              <input
                id="room-cluster"
                type="text"
                placeholder="CLUSTER_702"
                value={utilityGroupCode}
                onChange={(e) => setUtilityGroupCode(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-xs focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="room-name" className="mb-1 block text-sm font-medium text-slate-800">
              Tên hiển thị
            </label>
            <input
              id="room-name"
              type="text"
              placeholder="Ví dụ: Phòng P702 bé"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="room-rent" className="mb-1 block text-sm font-medium text-slate-800">
                Giá phòng cơ bản (VND)
              </label>
              <input
                id="room-rent"
                type="number"
                min={0}
                step={1}
                value={baseRentVnd}
                onChange={(e) => setBaseRentVnd(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="room-service" className="mb-1 block text-sm font-medium text-slate-800">
                Dịch vụ chung (VND / tháng)
              </label>
              <input
                id="room-service"
                type="number"
                min={0}
                step={1}
                value={commonServiceFeeVnd}
                onChange={(e) => setCommonServiceFeeVnd(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="room-electric" className="mb-1 block text-sm font-medium text-slate-800">
                Đơn giá điện (VND / kWh)
              </label>
              <input
                id="room-electric"
                type="number"
                min={0}
                step={1}
                value={electricUnitPriceVnd}
                onChange={(e) => setElectricUnitPriceVnd(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="room-water" className="mb-1 block text-sm font-medium text-slate-800">
                Đơn giá nước (VND / m³)
              </label>
              <input
                id="room-water"
                type="number"
                min={0}
                step={1}
                value={waterUnitPriceVnd}
                onChange={(e) => setWaterUnitPriceVnd(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="room-extra-fee" className="mb-1 block text-sm font-medium text-slate-800">
                Phụ thu riêng phòng (VND)
              </label>
              <input
                id="room-extra-fee"
                type="number"
                min={0}
                step={1}
                value={extraFeeVnd}
                onChange={(e) => setExtraFeeVnd(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="room-extra-note" className="mb-1 block text-sm font-medium text-slate-800">
                Lý do phụ thu (nếu có)
              </label>
              <input
                id="room-extra-note"
                type="text"
                placeholder="VD: Thêm người, gửi thêm xe..."
                value={extraFeeNote}
                onChange={(e) => setExtraFeeNote(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-11 rounded-xl border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-11 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {submitting ? 'Đang lưu...' : room ? 'Lưu thay đổi' : 'Tạo phòng'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
