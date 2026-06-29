import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { fetchTripWithDays } from '@/lib/api/itinerary';
import { TripEditor } from '@/components/editor/trip-editor';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tripId: string }>;
}): Promise<Metadata> {
  const { tripId } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from('trips').select('nome').eq('id', tripId).maybeSingle();
  return { title: data?.nome ?? 'Viaggio' };
}

export default async function TripPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;
  const supabase = await createClient();

  // RLS garantisce che si possa leggere solo un proprio viaggio.
  const trip = await fetchTripWithDays(supabase, tripId);
  if (!trip) notFound();

  const { data: profile } = await supabase
    .from('profiles')
    .select('geocoding_enabled')
    .maybeSingle();
  const defaultGeocoding = profile?.geocoding_enabled ?? true;

  return <TripEditor initialTrip={trip} defaultGeocoding={defaultGeocoding} />;
}
