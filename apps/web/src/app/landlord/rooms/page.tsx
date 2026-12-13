import { LandlordRoomsDashboard } from '@/components/LandlordRoomsDashboard';
import { loadLandlordPortalData } from '@/lib/landlord-server-data';

export const dynamic = 'force-dynamic';

export default async function LandlordRoomsPage() {
  const initialData = await loadLandlordPortalData();

  return (
    <LandlordRoomsDashboard
      initialRooms={initialData?.rooms ?? null}
      initialInvoices={initialData?.invoices ?? null}
      initialMonth={initialData?.billingMonth ?? null}
    />
  );
}
