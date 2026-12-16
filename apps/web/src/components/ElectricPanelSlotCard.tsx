'use client';

import {
  formatVnd,
  type BillingDraftResponse,
  type ElectricPanelSlotResult,
} from '@motel/shared';
import { CheckCircle, MagnifyingGlassPlus } from '@phosphor-icons/react';
import { getMeterPhotoUrl } from '@/lib/api-client';
import { SelectDropdown, type SelectOption } from './ui/SelectDropdown';

export interface SlotDraftState {
  slot: ElectricPanelSlotResult;
  roomId: string;
  prevElectric: string;
  currElectric: string;
  draft: BillingDraftResponse | null;
  saved: boolean;
  error: string | null;
}

interface ElectricPanelSlotCardProps {
  item: SlotDraftState;
  roomOptions: SelectOption[];
  onRoomChange: (nextRoomId: string) => void;
  onFieldChange: (field: 'prevElectric' | 'currElectric', val: string) => void;
  onSave: () => void;
  onZoom: (photoPath: string) => void;
}

export function ElectricPanelSlotCard({
  item,
  roomOptions,
  onRoomChange,
  onFieldChange,
  onSave,
  onZoom,
}: ElectricPanelSlotCardProps) {
  const usage = Math.max(0, Number(item.currElectric || 0) - Number(item.prevElectric || 0));
  const fee = usage * (item.draft?.electricUnitPriceVnd ?? 0);
  const confPct = Math.round(item.slot.ocr.confidence * 100);

  return (
    <div
      className={`flex flex-col rounded-xl border p-3.5 ${
        item.saved ? 'border-teal-300 bg-teal-50/40' : 'border-slate-200 bg-slate-50/40'
      }`}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-bold text-slate-900">Đồng hồ #{item.slot.slotIndex}</span>
        {item.slot.ocr.recognizedIndex !== null ? (
          <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-semibold text-teal-900">
            OCR: {item.slot.ocr.recognizedIndex} ({confPct}%)
          </span>
        ) : (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
            Nhập tay
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={() => onZoom(item.slot.croppedPhotoPath)}
        className="group relative mb-3 overflow-hidden rounded-lg border border-slate-200 bg-white"
      >
        <img
          src={getMeterPhotoUrl(item.slot.croppedPhotoPath)}
          alt={`Đồng hồ #${item.slot.slotIndex}`}
          loading="lazy"
          decoding="async"
          className="h-44 w-full object-contain"
        />
        <span className="absolute right-1.5 bottom-1.5 inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-slate-900/75 px-2 py-0.5 text-[11px] font-medium text-white">
          <MagnifyingGlassPlus size={12} aria-hidden="true" />
          Phóng to
        </span>
      </button>

      <div className="mb-2.5">
        <label className="mb-1 block text-[11px] font-medium text-slate-600">Gán vào phòng</label>
        <SelectDropdown
          value={item.roomId}
          options={roomOptions}
          onChange={onRoomChange}
          ariaLabel={`Chọn phòng cho đồng hồ ${item.slot.slotIndex}`}
        />
      </div>

      {!item.draft ? (
        <p className="rounded-lg bg-slate-100 px-2.5 py-2 text-[11px] text-slate-500">
          Phòng đang trống hoặc chưa chọn phòng có khách thuê.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Điện cũ</label>
              <input
                type="number"
                min={0}
                step={1}
                value={item.prevElectric}
                onChange={(e) => onFieldChange('prevElectric', e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600">Điện mới</label>
              <input
                type="number"
                min={0}
                step={1}
                value={item.currElectric}
                onChange={(e) => onFieldChange('currElectric', e.target.value)}
                className="h-9 w-full rounded-lg border border-teal-400 bg-white px-2.5 font-mono text-xs font-bold text-slate-900"
              />
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-xs">
            <span className="text-slate-500">{usage} kWh</span>
            <span className="font-mono font-bold text-slate-900 tabular-nums">
              {formatVnd(fee)}
            </span>
          </div>

          {item.error && <p className="mt-1.5 text-[11px] font-medium text-rose-700">{item.error}</p>}

          <button
            type="button"
            disabled={item.saved}
            onClick={onSave}
            className={`mt-2.5 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg text-xs font-semibold ${
              item.saved
                ? 'bg-teal-100 text-teal-900'
                : 'border border-teal-700 bg-white text-teal-800 hover:bg-teal-50'
            }`}
          >
            {item.saved ? (
              <>
                <CheckCircle size={15} weight="fill" aria-hidden="true" />
                Đã lưu điện {item.draft.roomCode}
              </>
            ) : (
              `Lưu điện ${item.draft.roomCode}`
            )}
          </button>
        </>
      )}
    </div>
  );
}
