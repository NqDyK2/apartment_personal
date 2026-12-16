import { LandlordAnalyticsView } from '@/components/LandlordAnalyticsView';
import { loadLandlordAnalyticsServer } from '@/lib/landlord-server-data';

export const dynamic = 'force-dynamic';

export default async function LandlordAnalyticsPage() {
  const initialData = await loadLandlordAnalyticsServer();

  return <LandlordAnalyticsView initialData={initialData} />;
}
