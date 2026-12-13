'use client';

import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { logoutSession } from '@/lib/api-client';
import { LandlordHeader } from './LandlordHeader';

interface LandlordShellProps {
  displayName: string;
  children: ReactNode;
}

export function LandlordShell({ displayName, children }: LandlordShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  // Login page has its own centered layout without the portal header
  if (pathname === '/landlord/login') {
    return <>{children}</>;
  }

  const activeTab = pathname.startsWith('/landlord/billing')
    ? 'billing'
    : pathname.startsWith('/landlord/analytics')
      ? 'analytics'
      : 'rooms';

  async function handleLogout() {
    await logoutSession();
    router.push('/landlord/login');
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <LandlordHeader
          activeTab={activeTab}
          displayName={displayName}
          onLogout={() => void handleLogout()}
        />
        {children}
      </div>
    </main>
  );
}
