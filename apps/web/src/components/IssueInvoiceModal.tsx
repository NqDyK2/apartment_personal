'use client';

import {
  formatVnd,
  type BillingDraftResponse,
  type InvoiceDto,
  type OcrScanResult,
} from '@motel/shared';
import { Calculator, Info, WarningCircle, X } from '@phosphor-icons/react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ApiClientError,
  fetchBillingDraft,
  issueMonthlyInvoice,
  uploadMeterPhoto,
} from '@/lib/api-client';
import { Cluster702SplitModal } from './Cluster702SplitModal';
import { MeterUploadCard } from './MeterUploadCard';

interface IssueInvoiceModalProps {
  roomId: number;
  billingMonth: string;
  onClose: () => void;
  onIssued: (invoice: InvoiceDto) => void;
}

export function IssueInvoiceModal({
  roomId,
  billingMonth,
  onClose,
  onIssued,
}: IssueInvoiceModalProps) {
  const [draft, setDraft] = useState<BillingDraftResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [prevElectric, setPrevElectric] = useState('0');
  const [currElectric, setCurrElectric] = useState('0');
  const [electricPhotoPath, setElectricPhotoPath] = useState<string | null>(null);
  const [electricOcr, setElectricOcr] = useState<OcrScanResult | null>(null);
  const [electricNote, setElectricNote] = useState<string | null>(null);
  const [uploadingElectric, setUploadingElectric] = useState(false);

  const [prevWater, setPrevWater] = useState('0');
  const [currWater, setCurrWater] = useState('0');
  const [waterPhotoPath, setWaterPhotoPath] = useState<string | null>(null);
  const [waterOcr, setWaterOcr] = useState<OcrScanResult | null>(null);
  const [waterNote, setWaterNote] = useState<string | null>(null);
  const [uploadingWater, setUploadingWater] = useState(false);

  const [clusterModalOpen, setClusterModalOpen] = useState(false);

  const [roomRentVnd, setRoomRentVnd] = useState('0');
  const [commonServiceFeeVnd, setCommonServiceFeeVnd] = useState('0');
  const [extraFeeVnd, setExtraFeeVnd] = useState('0');
  const [extraFeeNote, setExtraFeeNote] = useState('');

  useEffect(() => {
    let active = true;
    fetchBillingDraft(roomId, billingMonth)
      .then((data) => {
        if (!active) return;
        setDraft(data);
        setPrevElectric(String(data.suggestedPrevElectricIndex));
        setCurrElectric(
          String(data.existingInvoice?.currElectricIndex ?? data.suggestedPrevElectricIndex)
        );
        setElectricPhotoPath(data.existingInvoice?.electricPhotoPath ?? null);

        setPrevWater(String(data.suggestedPrevWaterIndex));
        setCurrWater(String(data.existingInvoice?.currWaterIndex ?? data.suggestedPrevWaterIndex));
        setWaterPhotoPath(data.existingInvoice?.waterPhotoPath ?? null);

        const isMonthly = data.existingInvoice?.invoiceType === 'MONTHLY_CYCLE';
        setRoomRentVnd(String(data.existingInvoice?.roomRentVnd ?? data.roomRentVnd));
        setCommonServiceFeeVnd(
          String(isMonthly ? data.existingInvoice!.commonServiceFeeVnd : data.commonServiceFeeVnd)
        );
        setExtraFeeVnd(String(isMonthly ? data.existingInvoice!.extraFeeVnd : data.extraFeeVnd));
        setExtraFeeNote(isMonthly ? data.existingInvoice!.extraFeeNote : data.extraFeeNote);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(
          err instanceof ApiClientError ? err.message : 'Không thể tải dữ liệu chốt hóa đơn.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [roomId, billingMonth]);

  async function handlePhotoUpload(kind: 'electric' | 'water', e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    if (kind === 'electric') setUploadingElectric(true);
    else setUploadingWater(true);

    try {
      const prevIdx = Math.trunc(Number(kind === 'electric' ? prevElectric : prevWater));
      const res = await uploadMeterPhoto(file, billingMonth, {
        meterType: kind === 'electric' ? 'ELECTRIC' : 'WATER',
        previousIndex: Number.isInteger(prevIdx) && prevIdx >= 0 ? prevIdx : undefined,
      });
      if (kind === 'electric') {
        setElectricPhotoPath(res.photoPath);
        setElectricOcr(res.ocr);
        if (res.ocr.recognizedIndex !== null) {
          setCurrElectric(String(res.ocr.recognizedIndex));
          setElectricNote(null);
        } else {
          setElectricNote(res.ocr.note || 'Đã lưu ảnh. Nhập chỉ số điện mới từ ảnh.');
        }
      } else {
        setWaterPhotoPath(res.photoPath);
        setWaterOcr(res.ocr);
        if (res.ocr.recognizedIndex !== null) {
          setCurrWater(String(res.ocr.recognizedIndex));
          setWaterNote(null);
        } else {
          setWaterNote(res.ocr.note || 'Đã lưu ảnh. Nhập chỉ số nước mới từ ảnh.');
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Tải ảnh thất bại.');
    } finally {
      if (kind === 'electric') setUploadingElectric(false);
      else setUploadingWater(false);
    }
  }

  const electricUsage = Math.max(0, Number(currElectric || 0) - Number(prevElectric || 0));
  const waterUsage = Math.max(0, Number(currWater || 0) - Number(prevWater || 0));
  const electricFee = electricUsage * (draft?.electricUnitPriceVnd ?? 0);
  const waterFee = waterUsage * (draft?.waterUnitPriceVnd ?? 0);
  const estimatedTotal =
    Math.trunc(Number(roomRentVnd || 0)) +
    Math.trunc(Number(commonServiceFeeVnd || 0)) +
    Math.trunc(Number(extraFeeVnd || 0)) +
    electricFee +
    waterFee;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const invoice = await issueMonthlyInvoice({
        roomId: draft.roomId,
        billingMonth,
        prevElectricIndex: Math.trunc(Number(prevElectric)),
        currElectricIndex: Math.trunc(Number(currElectric)),
        electricPhotoPath,
        prevWaterIndex: Math.trunc(Number(prevWater)),
        currWaterIndex: Math.trunc(Number(currWater)),
        waterPhotoPath,
        roomRentVnd: Math.trunc(Number(roomRentVnd)),
        commonServiceFeeVnd: Math.trunc(Number(commonServiceFeeVnd)),
        extraFeeVnd: Math.trunc(Number(extraFeeVnd || 0)),
        extraFeeNote: extraFeeNote.trim(),
      });
      onIssued(invoice);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Không thể chốt hóa đơn.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="issue-invoice-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 id="issue-invoice-title" className="text-lg font-bold text-slate-900">
              {draft
                ? `Chốt hóa đơn tháng ${billingMonth} — ${draft.roomCode}`
                : `Chốt hóa đơn tháng ${billingMonth}`}
            </h2>
            {draft && (
              <p className="text-xs text-slate-500">
                Khách thuê: {draft.tenantName} ({draft.roomName})
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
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

        {loading || !draft ? (
          <div className="py-10 text-center text-sm text-slate-500">Đang tải thông tin phòng...</div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {draft.utilityGroupCode === 'CLUSTER_702' && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-950">
                <div className="flex items-start gap-2">
                  <Info size={16} weight="fill" className="mt-0.5 shrink-0 text-sky-700" aria-hidden="true" />
                  <span>
                    Phòng thuộc <strong>Cụm 702 (P702 bé &amp; P702 to)</strong> dùng chung điện bếp &amp; nước.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setClusterModalOpen(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-sky-700 px-3 text-xs font-semibold text-white hover:bg-sky-800"
                >
                  <Calculator size={14} aria-hidden="true" />
                  Tính chia Cụm 702
                </button>
              </div>
            )}

            <MeterUploadCard
              kind="electric"
              unitPriceVnd={draft.electricUnitPriceVnd}
              prevIndex={prevElectric}
              currIndex={currElectric}
              usage={electricUsage}
              feeVnd={electricFee}
              photoPath={electricPhotoPath}
              ocrResult={electricOcr}
              note={electricNote}
              uploading={uploadingElectric}
              onPrevChange={setPrevElectric}
              onCurrChange={setCurrElectric}
              onPhotoChange={(e) => void handlePhotoUpload('electric', e)}
            />

            <MeterUploadCard
              kind="water"
              unitPriceVnd={draft.waterUnitPriceVnd}
              prevIndex={prevWater}
              currIndex={currWater}
              usage={waterUsage}
              feeVnd={waterFee}
              photoPath={waterPhotoPath}
              ocrResult={waterOcr}
              note={waterNote}
              uploading={uploadingWater}
              onPrevChange={setPrevWater}
              onCurrChange={setCurrWater}
              onPhotoChange={(e) => void handlePhotoUpload('water', e)}
            />

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Tiền phòng (VND)</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={roomRentVnd}
                  onChange={(e) => setRoomRentVnd(e.target.value)}
                  required
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Dịch vụ chung (VND)</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={commonServiceFeeVnd}
                  onChange={(e) => setCommonServiceFeeVnd(e.target.value)}
                  required
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Phụ thu (VND)</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={extraFeeVnd}
                  onChange={(e) => setExtraFeeVnd(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Ghi chú phụ thu</label>
              <input
                type="text"
                placeholder="VD: Thêm xe / Điện bếp cụm 702 chia 2..."
                value={extraFeeNote}
                onChange={(e) => setExtraFeeNote(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-teal-50 p-4">
              <span className="text-sm font-semibold text-teal-950">Tổng tiền hóa đơn kỳ {billingMonth}</span>
              <span className="font-mono text-2xl font-bold text-teal-800 tabular-nums">
                {formatVnd(estimatedTotal)}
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
                disabled={submitting}
                className="h-11 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {submitting ? 'Đang lưu...' : 'Chốt & Phát hành hóa đơn'}
              </button>
            </div>
          </form>
        )}
      </div>

      {clusterModalOpen && draft && (
        <Cluster702SplitModal
          billingMonth={billingMonth}
          electricUnitPriceVnd={draft.electricUnitPriceVnd}
          waterUnitPriceVnd={draft.waterUnitPriceVnd}
          onClose={() => setClusterModalOpen(false)}
          onApply={(shareVnd, note) => {
            setExtraFeeVnd(String(shareVnd));
            setExtraFeeNote(note);
            setClusterModalOpen(false);
          }}
        />
      )}
    </div>
  );
}
