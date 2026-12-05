'use client';

import type { AssignNewTenantInput, RoomDto } from '@motel/shared';
import { Warning, WarningCircle, X } from '@phosphor-icons/react';
import { useState, type FormEvent } from 'react';
import { ApiClientError, assignNewTenant } from '@/lib/api-client';

interface AssignTenantModalProps {
  room: RoomDto;
  onClose: () => void;
  onAssigned: () => void;
}

export function AssignTenantModal({ room, onClose, onAssigned }: AssignTenantModalProps) {
  const defaultMonth = new Date().toISOString().slice(0, 7);
  const [tenantName, setTenantName] = useState('');
  const [tenantPhone, setTenantPhone] = useState('');
  const [tenantNote, setTenantNote] = useState('');
  const [initialElectricIndex, setInitialElectricIndex] = useState('0');
  const [initialWaterIndex, setInitialWaterIndex] = useState('0');
  const [billingMonth, setBillingMonth] = useState(defaultMonth);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isReplacing = room.status === 'OCCUPIED' && room.activeTenancy !== null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    const payload: AssignNewTenantInput = {
      tenantName: tenantName.trim(),
      tenantPhone: tenantPhone.trim(),
      tenantNote: tenantNote.trim(),
      initialElectricIndex: Number(initialElectricIndex),
      initialWaterIndex: Number(initialWaterIndex),
      billingMonth,
    };

    try {
      await assignNewTenant(room.id, payload);
      onAssigned();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Không thể cập nhật người thuê mới.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="assign-modal-title" className="text-lg font-bold text-slate-900">
            {isReplacing
              ? `Đổi người thuê mới — ${room.code}`
              : `Thêm người thuê mới — ${room.code}`}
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

        {isReplacing && room.activeTenancy && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
            <Warning size={18} weight="fill" className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                Phòng đang có khách thuê: {room.activeTenancy.tenantName} ({room.activeTenancy.tenantPhone})
              </p>
              <p className="mt-1">
                Khi xác nhận, mật khẩu SĐT cũ sẽ bị khóa, toàn bộ hóa đơn của người cũ sẽ được ẩn khỏi cổng phòng (vẫn giữ để thống kê năm), và hệ thống sẽ tạo 01 hóa đơn tháng mới gồm tiền phòng và tiền dịch vụ chung cho người mới.
              </p>
            </div>
          </div>
        )}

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
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tenant-name" className="mb-1 block text-sm font-medium text-slate-800">
                Họ tên người thuê mới
              </label>
              <input
                id="tenant-name"
                type="text"
                placeholder="Nguyễn Văn A"
                value={tenantName}
                onChange={(e) => setTenantName(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="tenant-phone-new" className="mb-1 block text-sm font-medium text-slate-800">
                Số điện thoại (Mật khẩu phòng)
              </label>
              <input
                id="tenant-phone-new"
                type="tel"
                placeholder="0912345678"
                value={tenantPhone}
                onChange={(e) => setTenantPhone(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="init-electric" className="mb-1 block text-sm font-medium text-slate-800">
                Điện bàn giao
              </label>
              <input
                id="init-electric"
                type="number"
                min={0}
                value={initialElectricIndex}
                onChange={(e) => setInitialElectricIndex(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="init-water" className="mb-1 block text-sm font-medium text-slate-800">
                Nước bàn giao
              </label>
              <input
                id="init-water"
                type="number"
                min={0}
                value={initialWaterIndex}
                onChange={(e) => setInitialWaterIndex(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="init-month" className="mb-1 block text-sm font-medium text-slate-800">
                Tháng nhận phòng
              </label>
              <input
                id="init-month"
                type="month"
                value={billingMonth}
                onChange={(e) => setBillingMonth(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tenant-note" className="mb-1 block text-sm font-medium text-slate-800">
              Ghi chú (CCCD / Tiền cọc / Số người ở - tùy chọn)
            </label>
            <input
              id="tenant-note"
              type="text"
              placeholder="Ví dụ: Đã cọc 3.000.000đ, ở 2 người"
              value={tenantNote}
              onChange={(e) => setTenantNote(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
            />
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
              className="h-11 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting
                ? 'Đang xử lý...'
                : isReplacing
                  ? 'Xác nhận đổi người & Reset hóa đơn'
                  : 'Xác nhận nhận phòng'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
