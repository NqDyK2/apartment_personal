'use client';

import { Buildings, ChartBar, Receipt, Scan, SignOut } from '@phosphor-icons/react';
import Link from 'next/link';

interface LandlordHeaderProps {
  activeTab: 'rooms' | 'billing' | 'analytics';
  displayName: string;
  onLogout: () => void;
}

export function LandlordHeader({ activeTab, displayName, onLogout }: LandlordHeaderProps) {
  return (
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-700 text-white">
          {activeTab === 'billing' ? (
            <Receipt size={22} weight="duotone" aria-hidden="true" />
          ) : activeTab === 'analytics' ? (
            <ChartBar size={22} weight="duotone" aria-hidden="true" />
          ) : (
            <Buildings size={22} weight="duotone" aria-hidden="true" />
          )}
        </div>
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            {activeTab === 'billing'
              ? 'Chốt Hóa đơn & Thu tiền'
              : activeTab === 'analytics'
                ? 'Thống kê Doanh thu'
                : 'Quản lý Khu trọ 7 Tầng'}
          </h1>
          <p className="text-xs text-slate-500">Quản trị viên: {displayName}</p>
        </div>
      </div>

      <nav aria-label="Menu chủ trọ" className="flex flex-wrap items-center gap-2">
        {activeTab === 'rooms' ? (
          <span className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-teal-50 px-3.5 text-sm font-semibold text-teal-800">
            <Buildings size={18} weight="duotone" aria-hidden="true" />
            Sơ đồ Phòng
          </span>
        ) : (
          <Link
            href="/landlord/rooms"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Buildings size={18} aria-hidden="true" />
            Sơ đồ Phòng
          </Link>
        )}

        {activeTab === 'billing' ? (
          <span className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-teal-50 px-3.5 text-sm font-semibold text-teal-800">
            <Scan size={18} weight="duotone" aria-hidden="true" />
            Chốt Hóa đơn &amp; Thu tiền
          </span>
        ) : (
          <Link
            href="/landlord/billing"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Scan size={18} aria-hidden="true" />
            Chốt Hóa đơn &amp; Thu tiền
          </Link>
        )}

        {activeTab === 'analytics' ? (
          <span className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-teal-50 px-3.5 text-sm font-semibold text-teal-800">
            <ChartBar size={18} weight="duotone" aria-hidden="true" />
            Thống kê Doanh thu
          </span>
        ) : (
          <Link
            href="/landlord/analytics"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ChartBar size={18} aria-hidden="true" />
            Thống kê Doanh thu
          </Link>
        )}

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <SignOut size={18} aria-hidden="true" />
          <span>Đăng xuất</span>
        </button>
      </nav>
    </header>
  );
}
