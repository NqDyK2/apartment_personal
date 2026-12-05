import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Quản lý Nhà trọ — Cổng Chủ trọ & Người thuê',
  description: 'Hệ thống quản lý phòng trọ, tra cứu hóa đơn minh bạch và chốt điện nước tự động.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased selection:bg-emerald-100 selection:text-emerald-900">
        {children}
      </body>
    </html>
  );
}
