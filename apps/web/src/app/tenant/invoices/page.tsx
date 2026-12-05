import type { AuthSession, InvoiceDto } from '@motel/shared';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { TenantInvoicesView } from '@/components/TenantInvoicesView';
import { getApiBaseUrl } from '@/lib/api-client';

export const dynamic = 'force-dynamic';

type TenantSession = Extract<AuthSession, { role: 'TENANT' }>;

async function loadTenantInvoicesServer(): Promise<{
  session: TenantSession;
  invoices: InvoiceDto[];
} | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('motel_session');
  if (!sessionCookie) {
    redirect('/');
  }

  try {
    const res = await fetch(`${getApiBaseUrl()}/api/v1/tenant/invoices`, {
      cache: 'no-store',
      headers: {
        cookie: `motel_session=${sessionCookie.value}`,
      },
      signal: AbortSignal.timeout(4000),
    });

    if (res.status === 401 || res.status === 403) {
      redirect('/');
    }
    if (!res.ok) return null;

    return (await res.json()) as {
      session: TenantSession;
      invoices: InvoiceDto[];
    };
  } catch {
    return null;
  }
}

export default async function TenantInvoicesPage() {
  const initialData = await loadTenantInvoicesServer();

  return (
    <main className="min-h-screen bg-slate-50">
      <TenantInvoicesView
        initialSession={initialData?.session ?? null}
        initialInvoices={initialData?.invoices ?? null}
      />
    </main>
  );
}
