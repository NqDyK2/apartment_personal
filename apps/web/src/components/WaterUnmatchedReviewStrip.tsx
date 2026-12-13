'use client';

import type { OcrScanResult } from '@motel/shared';
import { getMeterPhotoUrl } from '@/lib/api-client';

export interface UnmatchedWaterPhoto {
  id: string;
  fileName: string;
  photoPath: string;
  ocr: OcrScanResult;
  reasonLabel: string;
}

interface WaterUnmatchedReviewStripProps {
  items: UnmatchedWaterPhoto[];
  rooms: Array<{ roomId: number; roomCode: string }>;
  onAssign: (photoId: string, roomId: number) => void;
  onZoom: (photoPath: string) => void;
}

export function WaterUnmatchedReviewStrip({
  items,
  rooms,
  onAssign,
  onZoom,
}: WaterUnmatchedReviewStripProps) {
  if (items.length === 0) return null;

  return (
    <div className="mb-4 space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5">
      <p className="text-xs font-bold text-amber-950">
        Cần bạn chọn phòng cho {items.length} ảnh nước (tránh ghép nhầm phòng):
      </p>
      <div className="space-y-2">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-white p-2.5"
          >
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onZoom(item.photoPath)}
                className="shrink-0 overflow-hidden rounded border border-slate-200"
              >
                <img
                  src={getMeterPhotoUrl(item.photoPath)}
                  alt={item.fileName}
                  className="h-14 w-14 object-cover"
                />
              </button>
              <div className="text-xs">
                <p className="font-semibold text-slate-900">
                  OCR: {item.ocr.recognizedIndex ?? 'Chưa đọc được'} · {item.fileName}
                </p>
                <p className="text-[11px] text-amber-800">{item.reasonLabel}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {rooms.map((r) => (
                <button
                  key={r.roomId}
                  type="button"
                  onClick={() => onAssign(item.id, r.roomId)}
                  className="h-8 rounded-lg border border-sky-600 bg-sky-50 px-2.5 text-xs font-semibold text-sky-900 hover:bg-sky-100"
                >
                  Gán {r.roomCode}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
