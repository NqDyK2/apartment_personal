import { LandlordBillingView } from '@/components/LandlordBillingView';
import { loadLandlordPortalData } from '@/lib/landlord-server-data';

export const dynamic = 'force-dynamic';

export default async function LandlordBillingPage() {
  const initialData = await loadLandlordPortalData();

  return (
    <LandlordBillingView
      initialRooms={initialData?.rooms ?? null}
      initialInvoices={initialData?.invoices ?? null}
      initialMonth={initialData?.billingMonth ?? null}
    />
  );
}
