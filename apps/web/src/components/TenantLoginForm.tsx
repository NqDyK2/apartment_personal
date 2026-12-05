'use client';

import type { PublicRoomOption } from '@motel/shared';
import { ArrowRight, Buildings, DoorOpen, Phone, WarningCircle } from '@phosphor-icons/react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ApiClientError, loginTenant } from '@/lib/api-client';

interface TenantLoginFormProps {
  initialRooms: PublicRoomOption[];
}

export function TenantLoginForm({ initialRooms }: TenantLoginFormProps) {
  const router = useRouter();
  const [roomId, setRoomId] = useState<string>(initialRooms[0] ? String(initialRooms[0].id) : '');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!roomId) {
      setErrorMsg('Hiện chưa có phòng nào đang cho thuê. Vui lòng liên hệ chủ trọ.');
      return;
    }
    setSubmitting(true);
    try {
      await loginTenant({ roomId: Number(roomId), phone });
      router.push('/tenant/invoices');
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Không thể đăng nhập. Vui lòng thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-teal-200/80 bg-white shadow-sm">
      <div className="border-b border-teal-100 bg-teal-50/70 px-6 py-5 sm:px-8">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
            <Buildings size={24} weight="duotone" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              Cổng Người Thuê Phòng
            </p>
            <h1 className="text-xl font-bold tracking-tight text-teal-950">
              Tra Cứu Hóa Đơn Hàng Tháng
            </h1>
          </div>
        </div>
      </div>

      <div className="p-6 sm:p-8">
        {errorMsg && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
          >
            <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="tenant-room" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Phòng bạn đang ở
            </label>
            <div className="relative">
              <DoorOpen
                size={18}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-teal-700"
                aria-hidden="true"
              />
              <select
                id="tenant-room"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                disabled={initialRooms.length === 0}
                className="h-11 w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 text-sm font-medium text-slate-900 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none disabled:bg-slate-100"
              >
                {initialRooms.length === 0 ? (
                  <option value="">Chưa có phòng nào đang cho thuê</option>
                ) : (
                  initialRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.code} — {r.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="tenant-phone" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Mật khẩu (Số điện thoại của bạn)
            </label>
            <div className="relative">
              <Phone
                size={18}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-teal-700"
                aria-hidden="true"
              />
              <input
                id="tenant-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="Ví dụ: 0912 345 678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Nhập đúng số điện thoại đã đăng ký với chủ trọ để xem tiền phòng và ảnh đồng hồ điện nước.
            </p>
          </div>

          <button
            type="submit"
            disabled={submitting || initialRooms.length === 0}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>{submitting ? 'Đang kiểm tra...' : 'Xem hóa đơn phòng'}</span>
            <ArrowRight size={18} weight="bold" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
