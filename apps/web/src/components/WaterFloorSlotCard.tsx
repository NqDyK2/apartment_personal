'use client';

import { formatVnd, type BillingDraftResponse, type OcrScanResult } from '@motel/shared';
import {
  Camera,
  CheckCircle,
  Drop,
  MagnifyingGlassPlus,
  Sparkle,
} from '@phosphor-icons/react';
import type { ChangeEvent, ClipboardEvent } from 'react';
import { getMeterPhotoUrl } from '@/lib/api-client';

export interface WaterRoomSlotState {
  roomId: number;
  roomCode: string;
  tenantName: string;
  draft: BillingDraftResponse | null;
  prevWater: string;
  currWater: string;
  photoPath: string | null;
  ocr: OcrScanResult | null;
  matchHint: string | null;
  uploading: boolean;
  saved: boolean;
  error: string | null;
}

interface WaterFloorSlotCardProps {
  item: WaterRoomSlotState;
  onFieldChange: (field: 'prevWater' | 'currWater', val: string) => void;
  onFileSelect: (file: File) => void;
  onSave: () => void;
  onZoom: (photoPath: string) => void;
}

export function WaterFloorSlotCard({
  item,
  onFieldChange,
  onFileSelect,
  onSave,
  onZoom,
}: WaterFloorSlotCardProps) {
  const usage = Math.max(0, Number(item.currWater || 0) - Number(item.prevWater || 0));
  const fee = usage * (item.draft?.waterUnitPriceVnd ?? 0);
  const confPct = item.ocr ? Math.round(item.ocr.confidence * 100) : 0;

  function handleInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) onFileSelect(file);
    e.target.value = '';
  }

  function handlePaste(e: ClipboardEvent<HTMLDivElement>) {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const clipItem of Array.from(items)) {
      if (clipItem.type.startsWith('image/')) {
        const file = clipItem.getAsFile();
        if (file) {
          e.preventDefault();
          onFileSelect(file);
          break;
        }
      }
    }
  }

  return (
    <div
      tabIndex={0}
      onPaste={handlePaste}
      className={`flex flex-col rounded-xl border p-3.5 outline-none focus:ring-2 focus:ring-sky-500/40 ${
        item.saved
          ? 'border-teal-300 bg-teal-50/40'
          : 'border-sky-200/80 bg-sky-50/30'
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Drop size={15} weight="duotone" className="shrink-0 text-sky-700" aria-hidden="true" />
            <span className="font-mono text-xs font-bold text-slate-900">{item.roomCode}</span>
          </div>
          <p className="truncate text-[11px] text-slate-500">{item.tenantName}</p>
        </div>

        <label className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-sky-300 bg-white px-2.5 text-[11px] font-semibold text-sky-900 hover:bg-sky-50">
          <Camera size={14} aria-hidden="true" />
          <span>{item.uploading ? 'Đang quét...' : 'Chọn ảnh'}</span>
          <input type="file" accept="image/*" onChange={handleInputChange} className="hidden" />
        </label>
      </div>

      {item.ocr && (
        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          {item.ocr.recognizedIndex !== null ? (
            <span className="rounded-full bg-teal-100 px-2 py-0.5 font-semibold text-teal-900">
              OCR: {item.ocr.recognizedIndex} ({confPct}%)
            </span>
          ) : (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">
              Nhập tay
            </span>
          )}
          {item.matchHint && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-100 px-2 py-0.5 font-medium text-sky-900">
              <Sparkle size={11} aria-hidden="true" />
              {item.matchHint}
            </span>
          )}
        </div>
      )}

      {item.photoPath ? (
        <div className="mb-2.5 flex items-end gap-2">
          <button
            type="button"
            onClick={() => onZoom(item.photoPath!)}
            className="group relative shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white"
            title="Phóng to ảnh đồng hồ nước"
          >
            <img
              src={getMeterPhotoUrl(item.photoPath)}
              alt={`Đồng hồ nước ${item.roomCode}`}
              loading="lazy"
              decoding="async"
              className="h-28 w-auto max-w-[130px] object-contain"
            />
            <span className="absolute right-1 bottom-1 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/75 text-white">
              <MagnifyingGlassPlus size={13} aria-hidden="true" />
            </span>
          </button>
          <button
            type="button"
            onClick={() => onZoom(item.photoPath!)}
            className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
          >
            <MagnifyingGlassPlus size={12} aria-hidden="true" />
            Phóng to
          </button>
        </div>
      ) : (
        <div className="mb-2.5 rounded-lg border border-dashed border-sky-200 bg-white/70 px-2.5 py-3 text-center text-[11px] text-slate-500">
          Chọn ảnh hoặc bấm vào ô này rồi nhấn <kbd className="rounded bg-slate-100 px-1 font-mono text-[10px]">Ctrl+V</kbd> để dán ảnh từ Zalo
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-600">Nước cũ</label>
          <input
            type="number"
            min={0}
            step={1}
            value={item.prevWater}
            onChange={(e) => onFieldChange('prevWater', e.target.value)}
            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 font-mono text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-600">Nước mới</label>
          <input
            type="number"
            min={0}
            step={1}
            value={item.currWater}
            onChange={(e) => onFieldChange('currWater', e.target.value)}
            className="h-9 w-full rounded-lg border border-sky-400 bg-white px-2.5 font-mono text-xs font-bold text-slate-900"
          />
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-xs">
        <span className="text-slate-500">{usage} m³</span>
        <span className="font-mono font-bold text-slate-900 tabular-nums">{formatVnd(fee)}</span>
      </div>

      {item.error && <p className="mt-1.5 text-[11px] font-medium text-rose-700">{item.error}</p>}

      <button
        type="button"
        disabled={item.saved || !item.draft}
        onClick={onSave}
        className={`mt-2.5 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg text-xs font-semibold ${
          item.saved
            ? 'bg-teal-100 text-teal-900'
            : 'border border-sky-700 bg-white text-sky-800 hover:bg-sky-50 disabled:opacity-50'
        }`}
      >
        {item.saved ? (
          <>
            <CheckCircle size={15} weight="fill" aria-hidden="true" />
            Đã lưu nước {item.roomCode}
          </>
        ) : (
          `Lưu nước ${item.roomCode}`
        )}
      </button>
    </div>
  );
}
