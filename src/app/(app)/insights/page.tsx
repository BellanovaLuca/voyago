import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { InsightsClient, type InsightsStats } from '@/components/insights/insights-client';

export const metadata: Metadata = { title: 'Esplora' };

export default async function InsightsPage() {
  const supabase = await createClient();

  const [tripsRes, daysRes, stopsRes] = await Promise.all([
    supabase.from('trips').select('id, valuta'),
    supabase.from('days').select('id, trip_id'),
    supabase
      .from('stops')
      .select('day_id, costo, durata_tragitto_min, distanza_dal_precedente_km, categoria, lat, lng'),
  ]);

  const trips = tripsRes.data ?? [];
  const days = daysRes.data ?? [];
  const stops = stopsRes.data ?? [];

  const tripValuta = new Map(trips.map((t) => [t.id, t.valuta]));
  const dayTrip = new Map(days.map((d) => [d.id, d.trip_id]));

  let totalKm = 0;
  let totalTravelMin = 0;
  const spend = new Map<string, number>();
  const coords: { lat: number; lng: number }[] = [];

  for (const s of stops) {
    if (s.distanza_dal_precedente_km != null) totalKm += s.distanza_dal_precedente_km;
    if (s.durata_tragitto_min != null) totalTravelMin += s.durata_tragitto_min;
    if (s.costo != null) {
      const tripId = dayTrip.get(s.day_id);
      const valuta = (tripId && tripValuta.get(tripId)) || 'EUR';
      spend.set(valuta, (spend.get(valuta) ?? 0) + s.costo);
    }
    if (s.lat != null && s.lng != null) coords.push({ lat: s.lat, lng: s.lng });
  }

  const spendByCurrency = [...spend.entries()]
    .filter(([, v]) => v > 0)
    .map(([valuta, total]) => ({ valuta, total }))
    .sort((a, b) => b.total - a.total);
  const stats: InsightsStats = {
    tripCount: trips.length,
    dayCount: days.length,
    stopCount: stops.length,
    totalKm: Math.round(totalKm * 10) / 10,
    totalTravelMin,
    spendByCurrency,
  };

  return <InsightsClient stats={stats} coords={coords} />;
}
