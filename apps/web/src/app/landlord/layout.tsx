import type { ReactNode } from 'react';
import { LandlordShell } from '@/components/LandlordShell';
import { loadLandlordDisplayNameServer } from '@/lib/landlord-server-data';

export default async function LandlordLayout({ children }: { children: ReactNode }) {
  const displayName = (await loadLandlordDisplayNameServer()) ?? 'Chủ trọ';
  return <LandlordShell displayName={displayName}>{children}</LandlordShell>;
}
