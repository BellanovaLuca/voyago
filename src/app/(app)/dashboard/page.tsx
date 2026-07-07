import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { fetchTripCards } from '@/lib/api/trips';
import { DashboardClient } from '@/components/dashboard/dashboard-client';

export const metadata: Metadata = { title: 'I tuoi viaggi' };

export default async function DashboardPage() {
  const supabase = await createClient();
  // Niente catch->[]: un errore DB deve emergere nell'error boundary, non
  // travestirsi da "Nessun viaggio ancora".
  const trips = await fetchTripCards(supabase);
  return <DashboardClient initialTrips={trips} />;
}
