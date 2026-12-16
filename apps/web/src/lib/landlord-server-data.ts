import type {
  AnnualRevenueAnalyticsResponse,
  AuthSession,
  LandlordInvoiceItem,
  RoomDto,
} from '@motel/shared';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getApiBaseUrl } from './api-client';

export interface LandlordPortalServerData {
  displayName: string;
  billingMonth: string;
  rooms: RoomDto[];
  invoices: LandlordInvoiceItem[];
}

export async function loadLandlordDisplayNameServer(): Promise<string | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('motel_session');
  if (!sessionCookie) return null;

  try {
    const res = await fetch(`${getApiBaseUrl()}/api/v1/auth/me`, {
      cache: 'no-store',
      headers: { cookie: `motel_session=${sessionCookie.value}` },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { session: AuthSession | null };
    if (data.session?.role === 'LANDLORD') {
      return data.session.displayName;
    }
    return null;
  } catch {
    return null;
  }
}

export async function loadLandlordPortalData(
  billingMonth = new Date().toISOString().slice(0, 7)
): Promise<LandlordPortalServerData | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('motel_session');
  if (!sessionCookie) {
    redirect('/landlord/login');
  }

  const headers = { cookie: `motel_session=${sessionCookie.value}` };
  const baseUrl = getApiBaseUrl();

  try {
    const [meRes, roomsRes, invRes] = await Promise.all([
      fetch(`${baseUrl}/api/v1/auth/me`, {
        cache: 'no-store',
        headers,
        signal: AbortSignal.timeout(4000),
      }),
      fetch(`${baseUrl}/api/v1/rooms`, {
        cache: 'no-store',
        headers,
        signal: AbortSignal.timeout(4000),
      }),
      fetch(`${baseUrl}/api/v1/billing/invoices?month=${encodeURIComponent(billingMonth)}`, {
        cache: 'no-store',
        headers,
        signal: AbortSignal.timeout(4000),
      }),
    ]);

    if (meRes.status === 401 || meRes.status === 403 || roomsRes.status === 401) {
      redirect('/landlord/login');
    }
    if (!meRes.ok || !roomsRes.ok || !invRes.ok) {
      return null;
    }

    const meData = (await meRes.json()) as { session: AuthSession | null };
    if (!meData.session || meData.session.role !== 'LANDLORD') {
      redirect('/landlord/login');
    }

    const roomsData = (await roomsRes.json()) as { rooms: RoomDto[] };
    const invData = (await invRes.json()) as { invoices: LandlordInvoiceItem[] };

    return {
      displayName: meData.session.displayName,
      billingMonth,
      rooms: roomsData.rooms,
      invoices: invData.invoices,
    };
  } catch {
    return null;
  }
}

export async function loadLandlordAnalyticsServer(
  year = new Date().getFullYear()
): Promise<AnnualRevenueAnalyticsResponse | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('motel_session');
  if (!sessionCookie) {
    redirect('/landlord/login');
  }

  try {
    const res = await fetch(
      `${getApiBaseUrl()}/api/v1/analytics/revenue?year=${encodeURIComponent(String(year))}`,
      {
        cache: 'no-store',
        headers: { cookie: `motel_session=${sessionCookie.value}` },
        signal: AbortSignal.timeout(4000),
      }
    );

    if (res.status === 401 || res.status === 403) {
      redirect('/landlord/login');
    }
    if (!res.ok) return null;

    return (await res.json()) as AnnualRevenueAnalyticsResponse;
  } catch {
    return null;
  }
}
