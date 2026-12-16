'use client';

import { formatVnd, type OcrScanResult } from '@motel/shared';
import {
  Camera,
  CheckCircle,
  Drop,
  Lightning,
  MagnifyingGlassPlus,
  Sparkle,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { useState, type ChangeEvent } from 'react';
import { getMeterPhotoUrl } from '@/lib/api-client';

interface MeterUploadCardProps {
  kind: 'electric' | 'water';
  labelOverride?: string;
  unitPriceVnd: number;
  prevIndex: string;
  currIndex: string;
  usage: number;
  feeVnd: number;
  photoPath: string | null;
  ocrResult?: OcrScanResult | null;
  note: string | null;
  uploading: boolean;
  onPrevChange: (val: string) => void;
  onCurrChange: (val: string) => void;
  onPhotoChange: (e: ChangeEvent<HTMLInputElement>) => void;
}

export function MeterUploadCard({
  kind,
  labelOverride,
  unitPriceVnd,
  prevIndex,
  currIndex,
  usage,
  feeVnd,
  photoPath,
  ocrResult,
  note,
  uploading,
  onPrevChange,
  onCurrChange,
  onPhotoChange,
}: MeterUploadCardProps) {
  const [zoomOpen, setZoomOpen] = useState(false);
  const isElectric = kind === 'electric';
  const unitLabel = isElectric ? 'kWh' : 'm³';
  const title = labelOverride ?? `Đồng hồ ${isElectric ? 'Điện' : 'Nước'}`;
  const candidates = ocrResult?.candidates ?? [];
  const confidencePct = ocrResult ? Math.round(ocrResult.confidence * 100) : 0;

  return (
    <div
      className={`rounded-xl border p-4 ${
        isElectric ? 'border-amber-200/80 bg-amber-50/40' : 'border-sky-200/80 bg-sky-50/40'
      }`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span
          className={`flex items-center gap-1.5 text-sm font-bold ${
            isElectric ? 'text-amber-950' : 'text-sky-950'
          }`}
        >
          {isElectric ? (
            <Lightning size={18} weight="duotone" aria-hidden="true" />
          ) : (
            <Drop size={18} weight="duotone" aria-hidden="true" />
          )}
          {title} ({formatVnd(unitPriceVnd)}/{unitLabel})
        </span>

        <label
          className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border bg-white px-3 text-xs font-semibold transition-colors ${
            isElectric
              ? 'border-amber-300 text-amber-900 hover:bg-amber-50'
              : 'border-sky-300 text-sky-900 hover:bg-sky-50'
          }`}
        >
          <Camera size={16} aria-hidden="true" />
          <span>{uploading ? 'Đang quét OCR...' : `Chụp / Upload ảnh ${isElectric ? 'điện' : 'nước'}`}</span>
          <input type="file" accept="image/*" onChange={onPhotoChange} className="hidden" />
        </label>
      </div>

      {/* OCR Status Badge */}
      {ocrResult && (
        <div className="mb-2.5 flex flex-wrap items-center gap-2 text-xs">
          {ocrResult.recognizedIndex !== null ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2.5 py-0.5 font-semibold text-teal-900">
              <CheckCircle size={14} weight="fill" aria-hidden="true" />
              PaddleOCR: {ocrResult.recognizedIndex} ({confidencePct}% tin cậy)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-900">
              <WarningCircle size={14} weight="fill" aria-hidden="true" />
              Cần kiểm tra &amp; nhập tay
            </span>
          )}
          {typeof ocrResult.processingMs === 'number' && ocrResult.processingMs > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
              <Sparkle size={12} aria-hidden="true" />
              {(ocrResult.processingMs / 1000).toFixed(1)}s
            </span>
          )}
        </div>
      )}

      {note && (
        <p className={`mb-2.5 text-xs ${isElectric ? 'text-amber-900' : 'text-sky-900'}`}>{note}</p>
      )}

      {/* Alternative OCR Candidates */}
      {candidates.length > 1 && (
        <div className="mb-2.5 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-500">Gợi ý khác:</span>
          {candidates.map((cand) => {
            const active = String(cand) === currIndex;
            return (
              <button
                key={cand}
                type="button"
                onClick={() => onCurrChange(String(cand))}
                className={`rounded-md border px-2 py-0.5 font-mono text-xs font-semibold transition-colors ${
                  active
                    ? 'border-teal-600 bg-teal-700 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-teal-500'
                }`}
              >
                {cand}
              </button>
            );
          })}
        </div>
      )}

      {photoPath && (
        <div className="mb-3 flex items-end gap-3">
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            className="group relative shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white"
            title="Bấm để phóng to đối chiếu ảnh đồng hồ"
          >
            <img
              src={getMeterPhotoUrl(photoPath)}
              alt={`Ảnh ${title}`}
              loading="lazy"
              decoding="async"
              className="max-h-36 w-auto max-w-[160px] object-contain"
            />
            <span className="absolute right-1.5 bottom-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/75 text-white shadow-xs transition-transform group-hover:scale-105">
              <MagnifyingGlassPlus size={15} aria-hidden="true" />
            </span>
          </button>
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <MagnifyingGlassPlus size={14} aria-hidden="true" />
            Phóng to ảnh
          </button>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Chỉ số cũ</label>
          <input
            type="number"
            min={0}
            step={1}
            value={prevIndex}
            onChange={(e) => onPrevChange(e.target.value)}
            required
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Chỉ số mới</label>
          <input
            type="number"
            min={0}
            step={1}
            value={currIndex}
            onChange={(e) => onCurrChange(e.target.value)}
            required
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm"
          />
        </div>
        <div className="flex flex-col justify-end rounded-lg bg-white/80 px-3 py-2 text-xs">
          <span className="text-slate-500">
            Tiêu thụ: {usage} {unitLabel}
          </span>
          <span className="font-mono font-bold text-slate-900 tabular-nums">
            {formatVnd(feeVnd)}
          </span>
        </div>
      </div>

      {/* Lightbox Zoom */}
      {zoomOpen && photoPath && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Phóng to ảnh ${title}`}
          onClick={() => setZoomOpen(false)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-3xl overflow-hidden rounded-2xl bg-slate-900 p-2 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label="Đóng ảnh phóng to"
              className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/80 text-white hover:bg-slate-800"
            >
              <X size={20} />
            </button>
            <img
              src={getMeterPhotoUrl(photoPath)}
              alt={`Ảnh phóng to ${title}`}
              className="max-h-[84vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
