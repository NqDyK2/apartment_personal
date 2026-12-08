'use client';

import type { BillingDraftResponse, RoomDto } from '@motel/shared';
import { Camera, Lightning, WarningCircle, X } from '@phosphor-icons/react';
import { useState, type ChangeEvent } from 'react';
import {
  ApiClientError,
  fetchBillingDraft,
  getMeterPhotoUrl,
  issueMonthlyInvoice,
  uploadElectricPanelPhoto,
} from '@/lib/api-client';
import { ElectricPanelSlotCard, type SlotDraftState } from './ElectricPanelSlotCard';

interface ElectricPanelBatchModalProps {
  billingMonth: string;
  rooms: RoomDto[];
  initialFloor?: number | null;
  onClose: () => void;
  onSaved: (savedCount: number) => void;
}

export function ElectricPanelBatchModal({
  billingMonth,
  rooms,
  initialFloor = null,
  onClose,
  onSaved,
}: ElectricPanelBatchModalProps) {
  const [uploading, setUploading] = useState(false);
  const [savingAll, setSavingAll] = useState(false);
  const [detectedFloor, setDetectedFloor] = useState<number | null>(initialFloor);
  const [panelPhotoPath, setPanelPhotoPath] = useState<string | null>(null);
  const [slots, setSlots] = useState<SlotDraftState[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [zoomPhotoPath, setZoomPhotoPath] = useState<string | null>(null);

  const roomOptions = [
    { value: '', label: '-- Chọn phòng --' },
    ...rooms.map((r) => ({
      value: String(r.id),
      label: `${r.code} (${r.status === 'OCCUPIED' ? r.activeTenancy?.tenantName : 'Đang trống'})`,
    })),
  ];

  async function loadDraftForRoom(roomIdNum: number): Promise<BillingDraftResponse | null> {
    const room = rooms.find((r) => r.id === roomIdNum);
    if (!room || room.status !== 'OCCUPIED') return null;
    try {
      return await fetchBillingDraft(roomIdNum, billingMonth);
    } catch {
      return null;
    }
  }

  async function handlePanelUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setUploading(true);
    try {
      const res = await uploadElectricPanelPhoto(file, billingMonth, initialFloor ?? undefined);
      setDetectedFloor(res.detectedFloor ?? initialFloor);
      setPanelPhotoPath(res.panelPhotoPath);

      const enriched = await Promise.all(
        res.slots.map(async (slot): Promise<SlotDraftState> => {
          const draft = slot.suggestedRoomId ? await loadDraftForRoom(slot.suggestedRoomId) : null;
          return {
            slot,
            roomId: slot.suggestedRoomId ? String(slot.suggestedRoomId) : '',
            prevElectric: String(draft?.suggestedPrevElectricIndex ?? 0),
            currElectric:
              slot.ocr.recognizedIndex !== null
                ? String(slot.ocr.recognizedIndex)
                : String(draft?.existingInvoice?.currElectricIndex ?? ''),
            draft,
            saved: false,
            error: null,
          };
        })
      );
      setSlots(enriched);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Không thể quét ảnh bảng 3 đồng hồ điện.'
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleRoomChange(index: number, nextRoomId: string) {
    const roomIdNum = Number(nextRoomId);
    const draft =
      Number.isInteger(roomIdNum) && roomIdNum > 0 ? await loadDraftForRoom(roomIdNum) : null;
    setSlots((prev) =>
      prev.map((item, idx) =>
        idx === index
          ? {
              ...item,
              roomId: nextRoomId,
              draft,
              prevElectric: String(draft?.suggestedPrevElectricIndex ?? 0),
              saved: false,
              error: null,
            }
          : item
      )
    );
  }

  function updateSlotField(index: number, field: 'prevElectric' | 'currElectric', val: string) {
    setSlots((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: val, saved: false, error: null } : item
      )
    );
  }

  async function saveSingleSlot(index: number): Promise<boolean> {
    const item = slots[index];
    if (!item || !item.draft) return false;

    const prevE = Math.trunc(Number(item.prevElectric));
    const currE = Math.trunc(Number(item.currElectric));
    if (!Number.isInteger(currE) || currE < prevE) {
      setSlots((prev) =>
        prev.map((s, idx) =>
          idx === index ? { ...s, error: 'Chỉ số điện mới phải lớn hơn hoặc bằng chỉ số cũ.' } : s
        )
      );
      return false;
    }

    try {
      const existing = item.draft.existingInvoice;
      await issueMonthlyInvoice({
        roomId: item.draft.roomId,
        billingMonth,
        prevElectricIndex: prevE,
        currElectricIndex: currE,
        electricPhotoPath: item.slot.croppedPhotoPath,
        prevWaterIndex: existing?.prevWaterIndex ?? item.draft.suggestedPrevWaterIndex,
        currWaterIndex: existing?.currWaterIndex ?? item.draft.suggestedPrevWaterIndex,
        waterPhotoPath: existing?.waterPhotoPath ?? null,
      });
      setSlots((prev) =>
        prev.map((s, idx) => (idx === index ? { ...s, saved: true, error: null } : s))
      );
      return true;
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Lưu thất bại.';
      setSlots((prev) => prev.map((s, idx) => (idx === index ? { ...s, error: msg } : s)));
      return false;
    }
  }

  async function handleSaveAll() {
    setSavingAll(true);
    let count = 0;
    for (let i = 0; i < slots.length; i++) {
      const item = slots[i];
      if (item?.draft && !item.saved && item.currElectric.trim() !== '') {
        const ok = await saveSingleSlot(i);
        if (ok) count += 1;
      }
    }
    setSavingAll(false);
    if (count > 0) {
      onSaved(count);
    }
  }

  const readyToSaveCount = slots.filter(
    (s) => s.draft && !s.saved && s.currElectric.trim() !== ''
  ).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="electric-panel-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
    >
      <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2
              id="electric-panel-title"
              className="flex items-center gap-2 text-lg font-bold text-slate-900"
            >
              <Lightning size={20} weight="duotone" className="text-amber-600" aria-hidden="true" />
              {initialFloor
                ? `Quét ảnh 3 đồng hồ điện Tầng ${initialFloor} — Kỳ ${billingMonth}`
                : `Quét nhanh 1 ảnh 3 đồng hồ điện — Kỳ ${billingMonth}`}
            </h2>
            <p className="text-xs text-slate-500">
              {initialFloor
                ? `Ảnh sẽ được cắt riêng 3 đồng hồ và gán thẳng vào các phòng Tầng ${initialFloor} (không cần OCR nhận diện tầng).`
                : 'Tự động nhận diện tầng (VD: T3), cắt riêng từng đồng hồ và gán vào 3 phòng tương ứng.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại quét 3 đồng hồ"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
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

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-amber-50/50 p-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-amber-950">
            <span className="font-semibold">
              {panelPhotoPath ? 'Đã tải ảnh bảng điện:' : 'Chọn ảnh chụp cả 3 đồng hồ của 1 tầng:'}
            </span>
            {detectedFloor && (
              <span className="rounded-full bg-teal-700 px-2.5 py-0.5 font-bold text-white">
                Nhận diện: Tầng {detectedFloor} (T{detectedFloor})
              </span>
            )}
          </div>

          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-4 text-xs font-semibold text-white hover:bg-amber-700">
            <Camera size={16} aria-hidden="true" />
            <span>
              {uploading ? 'Đang tách & quét OCR 3 đồng hồ...' : 'Chọn ảnh 3 đồng hồ điện'}
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => void handlePanelUpload(e)}
              className="hidden"
            />
          </label>
        </div>

        {slots.length > 0 && (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              {slots.map((item, idx) => (
                <ElectricPanelSlotCard
                  key={item.slot.slotIndex}
                  item={item}
                  roomOptions={roomOptions}
                  onRoomChange={(val) => void handleRoomChange(idx, val)}
                  onFieldChange={(field, val) => updateSlotField(idx, field, val)}
                  onSave={() => void saveSingleSlot(idx)}
                  onZoom={setZoomPhotoPath}
                />
              ))}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <p className="text-xs text-slate-500">
                Lưu chỉ số điện &amp; ảnh đồng hồ đã cắt riêng cho từng phòng (giữ nguyên chỉ số
                nước hiện có để bạn chốt tiếp).
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 rounded-xl border border-slate-300 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  disabled={savingAll || readyToSaveCount === 0}
                  onClick={() => void handleSaveAll()}
                  className="h-10 rounded-xl bg-teal-700 px-5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {savingAll ? 'Đang lưu...' : `Chốt điện tất cả (${readyToSaveCount} phòng)`}
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {zoomPhotoPath && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomPhotoPath(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/85 p-4"
        >
          <img
            src={getMeterPhotoUrl(zoomPhotoPath)}
            alt="Ảnh phóng to đồng hồ điện"
            className="max-h-[85vh] max-w-[90vw] rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
