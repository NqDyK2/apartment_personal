'use client';

import { matchWaterPhotoToFloorRoom, type RoomDto } from '@motel/shared';
import { Camera, Drop, WarningCircle, X } from '@phosphor-icons/react';
import { useEffect, useState, type ChangeEvent } from 'react';
import {
  ApiClientError,
  fetchBillingDraft,
  getMeterPhotoUrl,
  issueMonthlyInvoice,
  uploadMeterPhoto,
} from '@/lib/api-client';
import { WaterFloorSlotCard, type WaterRoomSlotState } from './WaterFloorSlotCard';
import {
  WaterUnmatchedReviewStrip,
  type UnmatchedWaterPhoto,
} from './WaterUnmatchedReviewStrip';

interface WaterFloorBatchModalProps {
  floor: number;
  billingMonth: string;
  floorRooms: RoomDto[];
  onClose: () => void;
  onSaved: (savedCount: number) => void;
}

export function WaterFloorBatchModal({
  floor,
  billingMonth,
  floorRooms,
  onClose,
  onSaved,
}: WaterFloorBatchModalProps) {
  const [slots, setSlots] = useState<WaterRoomSlotState[]>([]);
  const [loadingDrafts, setLoadingDrafts] = useState(true);
  const [batchStatus, setBatchStatus] = useState<string | null>(null);
  const [unmatched, setUnmatched] = useState<UnmatchedWaterPhoto[]>([]);
  const [savingAll, setSavingAll] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [zoomPhotoPath, setZoomPhotoPath] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const occupied = floorRooms
      .filter((r) => r.status === 'OCCUPIED')
      .sort((a, b) => a.code.localeCompare(b.code, 'vi'));

    Promise.all(
      occupied.map(async (room): Promise<WaterRoomSlotState> => {
        const draft = await fetchBillingDraft(room.id, billingMonth).catch(() => null);
        return {
          roomId: room.id,
          roomCode: room.code,
          tenantName: room.activeTenancy?.tenantName ?? '',
          draft,
          prevWater: String(draft?.suggestedPrevWaterIndex ?? 0),
          currWater: String(
            draft?.existingInvoice?.currWaterIndex ?? draft?.suggestedPrevWaterIndex ?? 0
          ),
          photoPath: draft?.existingInvoice?.waterPhotoPath ?? null,
          ocr: null,
          matchHint: null,
          uploading: false,
          saved: false,
          error: draft ? null : 'Không tải được dữ liệu phòng.',
        };
      })
    )
      .then((list) => {
        if (active) setSlots(list);
      })
      .finally(() => {
        if (active) setLoadingDrafts(false);
      });

    return () => {
      active = false;
    };
  }, [floorRooms, billingMonth]);

  async function handleSingleRoomPhoto(roomId: number, file: File) {
    setErrorMsg(null);
    const target = slots.find((s) => s.roomId === roomId);
    const prevIdx = target ? Math.trunc(Number(target.prevWater)) : undefined;

    setSlots((prev) =>
      prev.map((s) => (s.roomId === roomId ? { ...s, uploading: true, error: null } : s))
    );

    try {
      const res = await uploadMeterPhoto(file, billingMonth, {
        meterType: 'WATER',
        previousIndex:
          typeof prevIdx === 'number' && Number.isInteger(prevIdx) && prevIdx >= 0
            ? prevIdx
            : undefined,
      });
      setSlots((prev) =>
        prev.map((s) =>
          s.roomId === roomId
            ? {
                ...s,
                uploading: false,
                photoPath: res.photoPath,
                ocr: res.ocr,
                matchHint: null,
                currWater:
                  res.ocr.recognizedIndex !== null ? String(res.ocr.recognizedIndex) : s.currWater,
                saved: false,
              }
            : s
        )
      );
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Tải ảnh thất bại.';
      setSlots((prev) =>
        prev.map((s) => (s.roomId === roomId ? { ...s, uploading: false, error: msg } : s))
      );
    }
  }

  async function handleMultiUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    setErrorMsg(null);
    const assignedIds = new Set<number>();

    for (let i = 0; i < files.length; i++) {
      const file = files[i]!;
      setBatchStatus(`Đang quét PaddleOCR ảnh nước ${i + 1}/${files.length}...`);
      try {
        const res = await uploadMeterPhoto(file, billingMonth, { meterType: 'WATER' });
        const match = matchWaterPhotoToFloorRoom({
          fileName: file.name,
          recognizedIndex: res.ocr.recognizedIndex,
          rooms: slots.map((s) => ({
            roomId: s.roomId,
            roomCode: s.roomCode,
            prevWaterIndex: Math.trunc(Number(s.prevWater || 0)),
            alreadyAssigned: assignedIds.has(s.roomId),
          })),
        });

        if (match.status === 'MATCHED') {
          assignedIds.add(match.roomId);
          const hint =
            match.reason === 'FILENAME' ? 'Khớp tên file' : 'Tự ghép theo chỉ số cũ';
          setSlots((prev) =>
            prev.map((s) =>
              s.roomId === match.roomId
                ? {
                    ...s,
                    photoPath: res.photoPath,
                    ocr: res.ocr,
                    matchHint: hint,
                    currWater:
                      res.ocr.recognizedIndex !== null
                        ? String(res.ocr.recognizedIndex)
                        : s.currWater,
                    saved: false,
                    error: null,
                  }
                : s
            )
          );
        } else {
          setUnmatched((prev) => [
            ...prev,
            {
              id: `${Date.now()}-${i}`,
              fileName: file.name,
              photoPath: res.photoPath,
              ocr: res.ocr,
              reasonLabel:
                match.status === 'AMBIGUOUS'
                  ? 'Có từ 2 phòng chỉ số nước gần nhau — hãy chọn đúng phòng'
                  : 'Chưa tự ghép được phòng — hãy chọn phòng thủ công',
            },
          ]);
        }
      } catch (err) {
        setErrorMsg(err instanceof ApiClientError ? err.message : 'Có lỗi khi tải ảnh đồng hồ nước.');
      }
    }
    setBatchStatus(null);
  }

  function assignUnmatchedToRoom(photoId: string, roomId: number) {
    const item = unmatched.find((u) => u.id === photoId);
    if (!item) return;

    setSlots((prev) =>
      prev.map((s) =>
        s.roomId === roomId
          ? {
              ...s,
              photoPath: item.photoPath,
              ocr: item.ocr,
              matchHint: 'Đã chọn thủ công',
              currWater:
                item.ocr.recognizedIndex !== null ? String(item.ocr.recognizedIndex) : s.currWater,
              saved: false,
              error: null,
            }
          : s
      )
    );
    setUnmatched((prev) => prev.filter((u) => u.id !== photoId));
  }

  function patchSlot(roomId: number, patch: Partial<WaterRoomSlotState>) {
    setSlots((prev) => prev.map((s) => (s.roomId === roomId ? { ...s, ...patch } : s)));
  }

  function updateField(roomId: number, field: 'prevWater' | 'currWater', val: string) {
    patchSlot(roomId, { [field]: val, saved: false, error: null });
  }

  async function saveSingleSlot(roomId: number): Promise<boolean> {
    const item = slots.find((s) => s.roomId === roomId);
    if (!item || !item.draft) return false;

    const prevW = Math.trunc(Number(item.prevWater));
    const currW = Math.trunc(Number(item.currWater));
    if (!Number.isInteger(currW) || currW < prevW) {
      patchSlot(roomId, { error: 'Chỉ số nước mới phải lớn hơn hoặc bằng chỉ số cũ.' });
      return false;
    }

    try {
      const existing = item.draft.existingInvoice;
      await issueMonthlyInvoice({
        roomId: item.draft.roomId,
        billingMonth,
        prevElectricIndex: existing?.prevElectricIndex ?? item.draft.suggestedPrevElectricIndex,
        currElectricIndex: existing?.currElectricIndex ?? item.draft.suggestedPrevElectricIndex,
        electricPhotoPath: existing?.electricPhotoPath ?? null,
        prevWaterIndex: prevW,
        currWaterIndex: currW,
        waterPhotoPath: item.photoPath,
      });
      patchSlot(roomId, { saved: true, error: null });
      return true;
    } catch (err) {
      patchSlot(roomId, { error: err instanceof ApiClientError ? err.message : 'Lưu thất bại.' });
      return false;
    }
  }

  async function handleSaveAll() {
    setSavingAll(true);
    let count = 0;
    for (const s of slots) {
      if (s.draft && !s.saved && s.currWater.trim() !== '') {
        const ok = await saveSingleSlot(s.roomId);
        if (ok) count += 1;
      }
    }
    setSavingAll(false);
    if (count > 0) {
      onSaved(count);
    }
  }

  const readyCount = slots.filter((s) => s.draft && !s.saved && s.currWater.trim() !== '').length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="water-floor-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
    >
      <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2
              id="water-floor-title"
              className="flex items-center gap-2 text-lg font-bold text-slate-900"
            >
              <Drop size={20} weight="duotone" className="text-sky-700" aria-hidden="true" />
              Chốt đồng hồ nước Tầng {floor} — Kỳ {billingMonth}
            </h2>
            <p className="text-xs text-slate-500">
              Upload cùng lúc nhiều ảnh nước Tầng {floor} (tự ghép an toàn) hoặc chọn/dán Ctrl+V trực tiếp vào từng phòng.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại chốt nước theo tầng"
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

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200/80 bg-sky-50/50 p-3.5">
          <div className="text-xs text-sky-950">
            <span className="font-semibold">
              {batchStatus ?? `Upload nhanh nhiều ảnh đồng hồ nước của Tầng ${floor} (tối đa ${slots.length} phòng):`}
            </span>
          </div>
          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl bg-sky-700 px-4 text-xs font-semibold text-white hover:bg-sky-800">
            <Camera size={16} aria-hidden="true" />
            <span>{batchStatus ? 'Đang xử lý...' : 'Chọn nhiều ảnh nước'}</span>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={batchStatus !== null}
              onChange={(e) => void handleMultiUpload(e)}
              className="hidden"
            />
          </label>
        </div>

        <WaterUnmatchedReviewStrip
          items={unmatched}
          rooms={slots.map((s) => ({ roomId: s.roomId, roomCode: s.roomCode }))}
          onAssign={assignUnmatchedToRoom}
          onZoom={setZoomPhotoPath}
        />

        {loadingDrafts ? (
          <div className="py-10 text-center text-sm text-slate-500">
            Đang tải chỉ số nước cũ của các phòng Tầng {floor}...
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              {slots.map((item) => (
                <WaterFloorSlotCard
                  key={item.roomId}
                  item={item}
                  onFieldChange={(field, val) => updateField(item.roomId, field, val)}
                  onFileSelect={(file) => void handleSingleRoomPhoto(item.roomId, file)}
                  onSave={() => void saveSingleSlot(item.roomId)}
                  onZoom={setZoomPhotoPath}
                />
              ))}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <p className="text-xs text-slate-500">
                Lưu chỉ số nước &amp; ảnh đồng hồ nước từng phòng (giữ nguyên chỉ số điện hiện có).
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
                  disabled={savingAll || readyCount === 0}
                  onClick={() => void handleSaveAll()}
                  className="h-10 rounded-xl bg-teal-700 px-5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {savingAll ? 'Đang lưu...' : `Chốt nước tất cả (${readyCount} phòng)`}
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
            alt="Ảnh phóng to đồng hồ nước"
            className="max-h-[85vh] max-w-[90vw] rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
