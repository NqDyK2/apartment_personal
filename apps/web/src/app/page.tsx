import type { PublicRoomOption } from '@motel/shared';
import Link from 'next/link';
import { TenantLoginForm } from '@/components/TenantLoginForm';
import { fetchApiHealth, getApiBaseUrl } from '@/lib/api-client';

export const dynamic = 'force-dynamic';

async function getInitialOccupiedRooms(): Promise<PublicRoomOption[]> {
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/v1/public/rooms`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { rooms?: PublicRoomOption[] };
    return data.rooms ?? [];
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const [rooms, health] = await Promise.all([getInitialOccupiedRooms(), fetchApiHealth()]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-teal-50/70 via-slate-50 to-slate-100 px-4 py-10">
      <TenantLoginForm initialRooms={rooms} />

      <footer className="mt-6 flex flex-col items-center gap-2.5 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1">
          <span
            className={`h-2 w-2 rounded-full ${
              health?.database.status === 'connected' ? 'bg-teal-600' : 'bg-amber-500'
            }`}
          />
          {health?.database.status === 'connected'
            ? 'Hệ thống sẵn sàng'
            : 'Đang chờ kết nối máy chủ'}
        </span>
        <Link
          href="/landlord/login"
          className="text-slate-500 underline-offset-4 hover:text-teal-800 hover:underline"
        >
          Dành cho Chủ trọ quản lý →
        </Link>
      </footer>
    </main>
  );
}
