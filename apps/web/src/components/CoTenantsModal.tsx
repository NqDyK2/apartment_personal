'use client';

import type { CoTenantDto } from '@motel/shared';
import {
  ArrowLeft,
  CheckCircle,
  Phone,
  ShieldStar,
  Trash,
  UserPlus,
  Users,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  addCoTenantAsLandlord,
  addCoTenantAsTenant,
  ApiClientError,
  fetchCoTenantsAsTenant,
  removeCoTenantAsLandlord,
  removeCoTenantAsTenant,
} from '@/lib/api-client';

interface CoTenantsModalProps {
  mode: 'LANDLORD' | 'TENANT';
  roomId?: number;
  roomCode: string;
  initialPrimaryTenant?: { fullName: string; phone: string } | null;
  initialCoTenants?: CoTenantDto[];
  currentCoTenantId?: number | null;
  isCurrentPrimaryTenant?: boolean;
  onClose: () => void;
  onChanged?: () => void;
}

export function CoTenantsModal({
  mode,
  roomId,
  roomCode,
  initialPrimaryTenant = null,
  initialCoTenants,
  currentCoTenantId = null,
  isCurrentPrimaryTenant = false,
  onClose,
  onChanged,
}: CoTenantsModalProps) {
  const [step, setStep] = useState<'LIST' | 'ADD'>('LIST');
  const [primaryTenant, setPrimaryTenant] = useState<{ fullName: string; phone: string } | null>(
    initialPrimaryTenant
  );
  const [list, setList] = useState<CoTenantDto[]>(initialCoTenants ?? []);
  const [loading, setLoading] = useState(mode === 'TENANT' && !initialCoTenants);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== 'TENANT') return;
    let active = true;
    setLoading(true);
    fetchCoTenantsAsTenant()
      .then((res) => {
        if (!active) return;
        setPrimaryTenant(res.primaryTenant);
        setList(res.coTenants);
      })
      .catch(() => {
        if (active) setErrorMsg('Không thể tải danh sách người trong phòng.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const created =
        mode === 'LANDLORD' && roomId
          ? await addCoTenantAsLandlord(roomId, { fullName: fullName.trim(), phone: phone.trim() })
          : await addCoTenantAsTenant({ fullName: fullName.trim(), phone: phone.trim() });
      setList((prev) => [...prev, created]);
      setFullName('');
      setPhone('');
      setStep('LIST');
      setSuccessMsg(`Đã thêm ${created.fullName} vào phòng ${roomCode}.`);
      onChanged?.();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Không thể thêm người ở cùng.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemove(id: number) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setDeletingId(id);
    try {
      if (mode === 'LANDLORD' && roomId) {
        await removeCoTenantAsLandlord(roomId, id);
      } else {
        await removeCoTenantAsTenant(id);
      }
      setList((prev) => prev.filter((item) => item.id !== id));
      onChanged?.();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Không thể xóa người ở cùng.');
    } finally {
      setDeletingId(null);
    }
  }

  const totalMembers = (primaryTenant ? 1 : 0) + list.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cotenants-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              {step === 'ADD' ? (
                <UserPlus size={22} weight="duotone" aria-hidden="true" />
              ) : (
                <Users size={22} weight="duotone" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 id="cotenants-modal-title" className="text-lg font-bold text-slate-900">
                {step === 'ADD'
                  ? `Thêm người ở cùng — ${roomCode}`
                  : `Người trong phòng ${roomCode} (${totalMembers})`}
              </h2>
              <p className="text-xs text-slate-500">
                {step === 'ADD'
                  ? `Nhập họ tên và SĐT để người này có thể đăng nhập xem hóa đơn phòng ${roomCode}.`
                  : 'Mọi thành viên trong danh sách đều dùng SĐT của mình để xem hóa đơn.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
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

        {successMsg && step === 'LIST' && (
          <div
            role="status"
            className="mb-4 flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs font-medium text-teal-900"
          >
            <CheckCircle size={16} weight="fill" className="shrink-0 text-teal-700" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
        )}

        {step === 'LIST' ? (
          <div className="space-y-4">
            {loading ? (
              <p className="py-6 text-center text-xs text-slate-500">Đang tải danh sách thành viên...</p>
            ) : (
              <ul className="space-y-2.5">
                {primaryTenant && (
                  <li className="flex items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50/50 px-4 py-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-bold text-slate-900">{primaryTenant.fullName}</p>
                        <span className="inline-flex items-center gap-1 rounded-full bg-teal-700 px-2 py-0.5 text-[10px] font-semibold text-white">
                          <ShieldStar size={11} weight="fill" aria-hidden="true" />
                          Người thuê chính
                        </span>
                        {mode === 'TENANT' && isCurrentPrimaryTenant && (
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-teal-800 ring-1 ring-teal-200">
                            Bạn
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 flex items-center gap-1 font-mono text-xs text-slate-600">
                        <Phone size={13} aria-hidden="true" />
                        <span>{primaryTenant.phone}</span>
                      </p>
                    </div>
                  </li>
                )}

                {list.map((person) => {
                  const isSelf = mode === 'TENANT' && currentCoTenantId === person.id;
                  return (
                    <li
                      key={person.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-semibold text-slate-900">{person.fullName}</p>
                          <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                            Ở cùng
                          </span>
                          {isSelf && (
                            <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                              Bạn
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 flex items-center gap-1 font-mono text-xs text-slate-600">
                          <Phone size={13} aria-hidden="true" />
                          <span>{person.phone}</span>
                        </p>
                      </div>

                      {!isSelf && (
                        <button
                          type="button"
                          disabled={deletingId === person.id}
                          onClick={() => void handleRemove(person.id)}
                          aria-label={`Xóa ${person.fullName}`}
                          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                        >
                          <Trash size={14} aria-hidden="true" />
                          <span>Xóa</span>
                        </button>
                      )}
                    </li>
                  );
                })}

                {list.length === 0 && (
                  <li className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                    Chưa có người ở cùng nào được thêm vào phòng này.
                  </li>
                )}
              </ul>
            )}

            <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="h-10 rounded-xl border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  setStep('ADD');
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
              >
                <UserPlus size={18} aria-hidden="true" />
                <span>Thêm người ở cùng</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleAdd} className="space-y-4">
            <div>
              <label htmlFor="cotenant-name" className="mb-1.5 block text-sm font-medium text-slate-800">
                Họ tên người ở cùng
              </label>
              <input
                id="cotenant-name"
                type="text"
                placeholder="Ví dụ: Nguyễn Thị B"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                autoFocus
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="cotenant-phone" className="mb-1.5 block text-sm font-medium text-slate-800">
                Số điện thoại đăng nhập
              </label>
              <input
                id="cotenant-phone"
                type="tel"
                inputMode="tel"
                placeholder="Ví dụ: 0912345678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm placeholder:font-sans focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setStep('LIST');
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Quay lại danh sách</span>
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                <UserPlus size={18} aria-hidden="true" />
                <span>{submitting ? 'Đang thêm...' : 'Xác nhận thêm'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
