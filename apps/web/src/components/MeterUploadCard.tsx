'use client';

import { formatVnd } from '@motel/shared';
import { Camera, Drop, Lightning } from '@phosphor-icons/react';
import type { ChangeEvent } from 'react';
import { getMeterPhotoUrl } from '@/lib/api-client';

interface MeterUploadCardProps {
  kind: 'electric' | 'water';
  unitPriceVnd: number;
  prevIndex: string;
  currIndex: string;
  usage: number;
  feeVnd: number;
  photoPath: string | null;
  note: string | null;
  uploading: boolean;
  onPrevChange: (val: string) => void;
  onCurrChange: (val: string) => void;
  onPhotoChange: (e: ChangeEvent<HTMLInputElement>) => void;
}

export function MeterUploadCard({
  kind,
  unitPriceVnd,
  prevIndex,
  currIndex,
  usage,
  feeVnd,
  photoPath,
  note,
  uploading,
  onPrevChange,
  onCurrChange,
  onPhotoChange,
}: MeterUploadCardProps) {
  const isElectric = kind === 'electric';
  const unitLabel = isElectric ? 'kWh' : 'm³';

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
          Đồng hồ {isElectric ? 'Điện' : 'Nước'} ({formatVnd(unitPriceVnd)}/{unitLabel})
        </span>

        <label
          className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border bg-white px-3 text-xs font-semibold ${
            isElectric
              ? 'border-amber-300 text-amber-900 hover:bg-amber-50'
              : 'border-sky-300 text-sky-900 hover:bg-sky-50'
          }`}
        >
          <Camera size={16} aria-hidden="true" />
          <span>{uploading ? 'Đang tải...' : `Upload ảnh ${isElectric ? 'điện' : 'nước'}`}</span>
          <input type="file" accept="image/*" onChange={onPhotoChange} className="hidden" />
        </label>
      </div>

      {note && (
        <p className={`mb-2 text-xs ${isElectric ? 'text-amber-900' : 'text-sky-900'}`}>{note}</p>
      )}

      {photoPath && (
        <img
          src={getMeterPhotoUrl(photoPath)}
          alt={`Ảnh đồng hồ ${isElectric ? 'điện' : 'nước'}`}
          className={`mb-3 max-h-40 rounded-lg border object-contain ${
            isElectric ? 'border-amber-200' : 'border-sky-200'
          }`}
        />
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
    </div>
  );
}
