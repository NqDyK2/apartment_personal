'use client';

import { ArrowRight, Key, ShieldCheck, User, WarningCircle } from '@phosphor-icons/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ApiClientError, loginLandlord } from '@/lib/api-client';

export function LandlordLoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await loginLandlord({ username, password });
      router.push('/landlord/rooms');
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
    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md">
      <div className="bg-slate-900 px-6 py-6 text-white sm:px-8">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white">
            <ShieldCheck size={26} weight="duotone" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-300">
              Khu Vực Quản Trị
            </p>
            <h1 className="text-xl font-bold tracking-tight">Đăng Nhập Chủ Trọ</h1>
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
            <label htmlFor="landlord-user" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Tên đăng nhập
            </label>
            <div className="relative">
              <User
                size={18}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="landlord-user"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 text-sm text-slate-900 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="landlord-pass" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Mật khẩu quản trị
            </label>
            <div className="relative">
              <Key
                size={18}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="landlord-pass"
                type="password"
                autoComplete="current-password"
                placeholder="Nhập mật khẩu chủ trọ"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>{submitting ? 'Đang xác thực...' : 'Vào bảng quản lý 7 tầng'}</span>
            <ArrowRight size={18} weight="bold" aria-hidden="true" />
          </button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-4 text-center">
          <Link href="/" className="text-xs font-medium text-teal-700 hover:underline">
            ← Quay lại cổng Người thuê xem hóa đơn
          </Link>
        </div>
      </div>
    </div>
  );
}
