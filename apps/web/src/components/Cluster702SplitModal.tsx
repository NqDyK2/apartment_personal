'use client';

import {
  formatVnd,
  type Cluster702SplitResponse,
  type OcrScanResult,
} from '@motel/shared';
import { Calculator, WarningCircle, X } from '@phosphor-icons/react';
import { useState, type ChangeEvent } from 'react';
import {
  ApiClientError,
  calculateCluster702SplitApi,
  uploadMeterPhoto,
} from '@/lib/api-client';
import { MeterUploadCard } from './MeterUploadCard';

interface Cluster702SplitModalProps {
  billingMonth: string;
  electricUnitPriceVnd: number;
  waterUnitPriceVnd: number;
  onClose: () => void;
  onApply: (shareVnd: number, note: string) => void;
}

export function Cluster702SplitModal({
  billingMonth,
  electricUnitPriceVnd,
  waterUnitPriceVnd,
  onClose,
  onApply,
}: Cluster702SplitModalProps) {
  const [prevKitchenElec, setPrevKitchenElec] = useState('0');
  const [currKitchenElec, setCurrKitchenElec] = useState('0');
  const [elecPhoto, setElecPhoto] = useState<string | null>(null);
  const [elecOcr, setElecOcr] = useState<OcrScanResult | null>(null);
  const [uploadingElec, setUploadingElec] = useState(false);

  const [prevWater, setPrevWater] = useState('0');
  const [currWater, setCurrWater] = useState('0');
  const [waterPhoto, setWaterPhoto] = useState<string | null>(null);
  const [waterOcr, setWaterOcr] = useState<OcrScanResult | null>(null);
  const [uploadingWater, setUploadingWater] = useState(false);

  const [activeRoomCount, setActiveRoomCount] = useState<1 | 2>(2);
  const [singleMode, setSingleMode] = useState<'FULL' | 'HALF'>('FULL');
  const [result, setResult] = useState<Cluster702SplitResponse | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleUpload(kind: 'electric' | 'water', e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    if (kind === 'electric') setUploadingElec(true);
    else setUploadingWater(true);

    try {
      const prevIdx = Math.trunc(Number(kind === 'electric' ? prevKitchenElec : prevWater));
      const res = await uploadMeterPhoto(file, billingMonth, {
        meterType: kind === 'electric' ? 'ELECTRIC' : 'WATER',
        previousIndex: Number.isInteger(prevIdx) && prevIdx > 0 ? prevIdx : undefined,
      });
      if (kind === 'electric') {
        setElecPhoto(res.photoPath);
        setElecOcr(res.ocr);
        if (res.ocr.recognizedIndex !== null) {
          setCurrKitchenElec(String(res.ocr.recognizedIndex));
        }
      } else {
        setWaterPhoto(res.photoPath);
        setWaterOcr(res.ocr);
        if (res.ocr.recognizedIndex !== null) {
          setCurrWater(String(res.ocr.recognizedIndex));
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Tải ảnh thất bại.');
    } finally {
      if (kind === 'electric') setUploadingElec(false);
      else setUploadingWater(false);
    }
  }

  async function handleCalculate() {
    setErrorMsg(null);
    setCalculating(true);
    try {
      const split = await calculateCluster702SplitApi({
        prevKitchenElectricIndex: Math.trunc(Number(prevKitchenElec || 0)),
        currKitchenElectricIndex: Math.trunc(Number(currKitchenElec || 0)),
        electricUnitPriceVnd,
        prevSharedWaterIndex: Math.trunc(Number(prevWater || 0)),
        currSharedWaterIndex: Math.trunc(Number(currWater || 0)),
        waterUnitPriceVnd,
        activeRoomCount,
        singleOccupantMode: singleMode,
      });
      setResult(split);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Không thể tính chia cụm 702.');
    } finally {
      setCalculating(false);
    }
  }

  const elecUsage = Math.max(0, Number(currKitchenElec || 0) - Number(prevKitchenElec || 0));
  const waterUsage = Math.max(0, Number(currWater || 0) - Number(prevWater || 0));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cluster-702-title"
      className="fixed inset-0 z-[55] flex items-center justify-center bg-slate-900/60 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calculator size={20} weight="duotone" className="text-sky-700" aria-hidden="true" />
            <h3 id="cluster-702-title" className="text-base font-bold text-slate-900">
              Tính chia điện bếp &amp; nước chung Cụm 702
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại Cụm 702"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
          >
            <WarningCircle size={16} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="space-y-3">
          <MeterUploadCard
            kind="electric"
            labelOverride="Điện bếp chung Cụm 702"
            unitPriceVnd={electricUnitPriceVnd}
            prevIndex={prevKitchenElec}
            currIndex={currKitchenElec}
            usage={elecUsage}
            feeVnd={elecUsage * electricUnitPriceVnd}
            photoPath={elecPhoto}
            ocrResult={elecOcr}
            note={elecOcr?.note ?? null}
            uploading={uploadingElec}
            onPrevChange={setPrevKitchenElec}
            onCurrChange={setCurrKitchenElec}
            onPhotoChange={(e) => void handleUpload('electric', e)}
          />

          <MeterUploadCard
            kind="water"
            labelOverride="Nước chung Cụm 702"
            unitPriceVnd={waterUnitPriceVnd}
            prevIndex={prevWater}
            currIndex={currWater}
            usage={waterUsage}
            feeVnd={waterUsage * waterUnitPriceVnd}
            photoPath={waterPhoto}
            ocrResult={waterOcr}
            note={waterOcr?.note ?? null}
            uploading={uploadingWater}
            onPrevChange={setPrevWater}
            onCurrChange={setCurrWater}
            onPhotoChange={(e) => void handleUpload('water', e)}
          />

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <span className="mb-2 block font-semibold text-slate-700">
              Số phòng đang ở trong Cụm 702 (P702 bé &amp; P702 to)
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveRoomCount(2)}
                className={`rounded-lg border px-3 py-1.5 font-semibold ${
                  activeRoomCount === 2
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                Cả 2 phòng đang ở (Chia 50/50)
              </button>
              <button
                type="button"
                onClick={() => setActiveRoomCount(1)}
                className={`rounded-lg border px-3 py-1.5 font-semibold ${
                  activeRoomCount === 1
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                Chỉ 1 phòng đang ở
              </button>
            </div>

            {activeRoomCount === 1 && (
              <div className="mt-2.5 flex flex-wrap gap-2 border-t border-slate-200 pt-2">
                <button
                  type="button"
                  onClick={() => setSingleMode('FULL')}
                  className={`rounded-md border px-2.5 py-1 font-medium ${
                    singleMode === 'FULL'
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  Tính 100% cho phòng đang ở
                </button>
                <button
                  type="button"
                  onClick={() => setSingleMode('HALF')}
                  className={`rounded-md border px-2.5 py-1 font-medium ${
                    singleMode === 'HALF'
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  Vẫn chia 50% (chủ trọ chịu phần trống)
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => void handleCalculate()}
            disabled={calculating}
            className="h-10 w-full rounded-xl bg-sky-700 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50"
          >
            {calculating ? 'Đang tính...' : 'Tính số tiền chia cho mỗi phòng'}
          </button>

          {result && (
            <div className="rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-xs text-teal-950">
              <div className="flex items-center justify-between">
                <span>Tổng chung Cụm 702:</span>
                <span className="font-mono font-bold tabular-nums">
                  {formatVnd(result.totalSharedVnd)}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-sm font-bold text-teal-800">
                <span>Mỗi phòng áp dụng:</span>
                <span className="font-mono tabular-nums">
                  {formatVnd(result.roomSharesVnd[0] ?? 0)}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-teal-900">{result.breakdownNote}</p>
              <button
                type="button"
                onClick={() => onApply(result.roomSharesVnd[0] ?? 0, result.breakdownNote)}
                className="mt-3 h-9 w-full rounded-lg bg-teal-700 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Áp dụng vào Phụ thu phòng này
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
